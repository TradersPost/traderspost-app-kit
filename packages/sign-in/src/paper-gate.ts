// The way to TradersPost for a program that is not trusted with real money: a bot, or what an AI wrote. It gets the address of this gate and a key that
// only works here. The token stays with the one who opened the gate. What is not known to be harmless does not get through.

import { randomBytes, timingSafeEqual } from 'node:crypto'
import { createServer, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { Readable } from 'node:stream'

const API = 'https://api.traderspost.io'

/** Orders and positions of one account. */
const TRADING =
    /^\/v1\/connection-accounts\/([\w-]+)\/(?:orders|positions)(?:\/[^/]+)?$/

/** These change nothing, though they are not a GET. */
const HARMLESS = ['/v1/streaming/sessions', '/v1/signals/build']

/** Whoever has the address of a webhook can trade with it, without a token and past this gate. */
const SECRET = /webhook/i

/** Others could ask for another method than the one seen here. */
const PASSED = ['accept', 'content-type', 'idempotency-key', 'user-agent']
const RETURNED = ['content-type', 'retry-after', 'link', 'x-request-id']

const MOST_BYTES = 1024 * 1024

export interface PaperGateOptions {
    /** Gives the access token, as `token` of a sign-in does. */
    token: () => string | Promise<string>
    /** The API behind the gate. Default: TradersPost itself. */
    api?: string | undefined
}

interface Answer {
    status: number
    headers: Record<string, string>
    body: ReadableStream | null
}

export class PaperGate {
    /** For the program, in place of a token. */
    readonly key = `paper-${randomBytes(24).toString('hex')}`
    readonly #server: Server
    readonly #token: () => string | Promise<string>
    readonly #api: string
    /** The accounts that TradersPost said are paper. That never changes. */
    readonly #paper = new Set<string>()

    constructor({ token, api = API }: PaperGateOptions) {
        this.#token = token
        this.#api = api
        this.#server = createServer((request, response) => {
            this.#answer(request).then(
                ({ status, headers, body }) => {
                    response.writeHead(status, headers)
                    if (body === null) {
                        response.end()
                    } else {
                        Readable.fromWeb(body as never)
                            .on('error', () => response.destroy())
                            .pipe(response)
                    }
                },
                () => response.writeHead(502).end(),
            )
        })
    }

    /** Opens it for programs on this computer, and gives its address. Default: a port that is free. */
    async listen(port = 0): Promise<string> {
        await new Promise<void>((resolve, reject) =>
            this.#server
                .once('error', reject)
                .listen(port, '127.0.0.1', resolve),
        )

        return `http://127.0.0.1:${(this.#server.address() as AddressInfo).port}`
    }

    close(): Promise<void> {
        this.#server.closeAllConnections()

        return new Promise(resolve => this.#server.close(() => resolve()))
    }

    async #answer(request: IncomingMessage): Promise<Answer> {
        const { method = 'GET', url = '/', headers } = request
        if (!isSame(headers.authorization ?? '', `Bearer ${this.key}`)) {
            return refusal(
                401,
                'unauthorized',
                'This is not the key of the gate.',
            )
        }
        const [path = '', query = ''] = url.split('?', 2)
        const body = await textOf(request)
        const reason = await this.#whyNot(method, path, query, body)
        if (reason !== null) {
            return refusal(403, 'paper_only', reason)
        }
        let token: string
        try {
            token = await this.#token()
        } catch {
            return refusal(401, 'unauthorized', 'Sign in to TradersPost again.')
        }
        const response = await fetch(this.#api + url, {
            method,
            headers: {
                ...Object.fromEntries(
                    PASSED.flatMap(name =>
                        typeof headers[name] === 'string'
                            ? [[name, headers[name]]]
                            : [],
                    ),
                ),
                authorization: `Bearer ${token}`,
            },
            ...(body === '' || method === 'GET' ? {} : { body }),
            // The token must not follow to another address.
            redirect: 'manual',
        })

        return {
            status: response.status,
            headers: Object.fromEntries(
                RETURNED.flatMap(name => {
                    const value = response.headers.get(name)

                    return value === null ? [] : [[name, value]]
                }),
            ),
            body: response.body,
        }
    }

    /** Null when it may go through. */
    async #whyNot(
        method: string,
        path: string,
        query: string,
        body: string,
    ): Promise<string | null> {
        // One spelling for each address, so that nothing reads it in another way than this does.
        if (
            !/^\/v1\/[\w\-./%:]*$/.test(path) ||
            /%2f|%5c|%2e|\.\.|\/\//i.test(path)
        ) {
            return 'The gate does not know this address.'
        }
        if (method === 'GET') {
            return SECRET.test(decoded(path))
                ? 'Whoever has the address of a webhook can trade with it, so it does not get through the gate.'
                : null
        }
        if (method === 'POST' && HARMLESS.includes(path)) {
            return null
        }
        const id = TRADING.exec(path)?.[1]
        if (id === undefined) {
            return 'Through the gate a program can read, and trade in paper accounts. It cannot change anything else.'
        }
        if (
            isPaperQuery(query) &&
            isPaperBody(body) &&
            (await this.#isPaper(id))
        ) {
            return null
        }

        return 'This is not known to be a paper account, and through the gate a program can only trade in those.'
    }

    /** Only when TradersPost says so. An account that is not found, or that has both sides, is none. */
    async #isPaper(id: string): Promise<boolean> {
        if (this.#paper.has(id)) {
            return true
        }
        try {
            const response = await fetch(
                `${this.#api}/v1/connection-accounts/${id}`,
                {
                    headers: { authorization: `Bearer ${await this.#token()}` },
                    redirect: 'manual',
                },
            )
            if (!response.ok) {
                return false
            }
            const account = (await response.json()) as {
                id?: unknown
                mode?: unknown
            } | null
            if (account?.id !== id || account.mode !== 'paper') {
                return false
            }
        } catch {
            return false
        }
        this.#paper.add(id)

        return true
    }
}

/** Some servers read `mode[]` or ` mode` as `mode` too, so those are refused. */
function isPaperQuery(query: string): boolean {
    return [...new URLSearchParams(query)].every(
        ([name, value]) =>
            !/^\W*mode/i.test(name) || (name === 'mode' && value === 'paper'),
    )
}

/** At any depth. What cannot be read is refused. */
function isPaperBody(body: string): boolean {
    let isPaper = true
    try {
        JSON.parse(body === '' ? '{}' : body, (name, value: unknown) => {
            if (name === 'mode' && value !== 'paper') {
                isPaper = false
            }

            return value
        })
    } catch {
        return false
    }

    return isPaper
}

/** What cannot be decoded is looked at as it is. */
function decoded(path: string): string {
    try {
        return decodeURIComponent(path)
    } catch {
        return path
    }
}

function isSame(one: string, other: string): boolean {
    const [a, b] = [Buffer.from(one), Buffer.from(other)]

    return a.length === b.length && timingSafeEqual(a, b)
}

async function textOf(request: IncomingMessage): Promise<string> {
    const parts: Buffer[] = []
    let size = 0
    for await (const part of request as AsyncIterable<Buffer>) {
        size += part.length
        if (size > MOST_BYTES) {
            throw new Error('This is too much for one request.')
        }
        parts.push(part)
    }

    return Buffer.concat(parts).toString()
}

/** In the form that the API has for errors, so that the SDK understands it. */
const refusal = (status: number, code: string, title: string): Answer => ({
    status,
    headers: { 'content-type': 'application/problem+json' },
    body: new Blob([
        JSON.stringify({
            type: 'about:blank',
            title,
            status,
            code,
            detail: title,
        }),
    ]).stream(),
})
