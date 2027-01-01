// A stand-in for the TradersPost API, for trying an app without an account and for its tests. Everything in it is invented and gone when it stops.

import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import {
    createServer,
    type IncomingMessage,
    type Server,
    type ServerResponse,
} from 'node:http'
import type { AddressInfo } from 'node:net'
import { ACCOUNTS, type MockAccount, type StreamedAccount } from './accounts.ts'
import type { StartStrategy } from './automation.ts'
import { type Market, now } from './market.ts'
import { MockOAuth, TOKEN } from './oauth.ts'
import { Problem } from './problem.ts'
import { SCENARIOS, type Scenario } from './scenarios.ts'
import { Scene } from './scene.ts'
import type { MockStreams } from './stream.ts'

const HOST = '127.0.0.1'
const MOST_BODY = 1_000_000

/** What a page of another address may send, and may read of an answer. */
const CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers':
        'Authorization, Content-Type, Idempotency-Key, X-Request-Id',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Expose-Headers':
        'RateLimit-Limit, RateLimit-Remaining, RateLimit-Reset, Retry-After, X-Request-Id, Idempotent-Replayed, Idempotency-Key-Kept, Allow',
}

export interface MockOptions {
    /** 0 takes one that is free. */
    port?: number
    /** How many seconds an access token lasts. */
    tokenLifetime?: number
    /** `ACCOUNTS` when it is left out. An empty list is a customer without any. */
    accounts?: MockAccount[]
    /** What the customer automates. One strategy when it is left out. */
    strategies?: StartStrategy[]
    /** What the mock is like, by its name in `SCENARIOS`. `MOCK_SCENARIO` in the environment when it is left out, and `default` without that. */
    scenario?: string
    /** The address that apps see, when something stands in front of the mock. `MOCK_URL` in the environment when it is left out. */
    url?: string
    /** Another time, or prices that were real once. `MOCK_FROM`, `MOCK_SPEED`, `MOCK_HOURS` and `MOCK_RECORDINGS`, a file, in the environment when it is left out. */
    market?: Market
}

export interface Mock {
    url: string
    /** Signs in without a page: a token that may do everything here. */
    token: string
    /** The accounts, to look at and to change what is in them. */
    accounts: StreamedAccount[]
    /** The first account at a broker. */
    at: (broker: string) => StreamedAccount
    /** One more result in Analytics, of a trade that closed just now in the first account at a broker. The stream tells of it. */
    addResult: (broker: string) => void
    /** What it is like now. */
    readonly scenario: Scenario
    /** Goes on like another scenario, by its name. What was done is only gone when one of the two has accounts or a market of its own. */
    play: (scenario: string) => void
    /** Starts the scenario over. */
    reset: () => void
    close: () => Promise<void>
}

export async function startMock({
    port = 0,
    tokenLifetime = 3_600,
    accounts = ACCOUNTS,
    strategies,
    scenario = process.env.MOCK_SCENARIO || 'default',
    url: shown = process.env.MOCK_URL,
    market = marketOf(process.env),
}: MockOptions = {}): Promise<Mock> {
    const server = createServer(
        {
            // Java offers HTTP/2 with an Upgrade header on calls that are not streams.
            shouldUpgradeCallback: ({ headers }) =>
                headers.upgrade?.toLowerCase() === 'websocket',
        },
        (request, response) => {
            answer(request, response).catch((error: unknown) => {
                console.error(error)
                response.writeHead(500).end()
            })
        },
    )
    await new Promise<void>((resolve, reject) => {
        server.once('error', reject)
        server.listen(port, HOST, resolve)
    })
    const url =
        shown ?? `http://${HOST}:${(server.address() as AddressInfo).port}`
    const oauth = new MockOAuth(url, tokenLifetime)
    const scene = sceneOr(() => server.close())
    server.on('upgrade', (request, socket, head) =>
        scene.streams.upgrade(request, socket, head),
    )

    /** An account or a scenario can be wrong, and then nothing is left running. */
    function sceneOr(stop: () => void): Scene {
        try {
            return new Scene(url, { accounts, strategies, market }, scenario)
        } catch (error) {
            stop()
            throw error
        }
    }

    function at(broker: string): StreamedAccount {
        const account = scene.accounts.find(({ slug }) => slug === broker)
        if (account === undefined) {
            throw new Error(`The mock has no account at ${broker}.`)
        }

        return account
    }

    function play(name: string): void {
        scene.play(name)
        if (isSignedOut()) {
            oauth.forget()
        }
    }

    const isSignedOut = () => scene.stage.conditions?.isSignedOut === true
    const current = (): Scenario => {
        const { name, title, description } = scene.stage

        return { name, title, description }
    }

    async function answer(
        request: IncomingMessage,
        response: ServerResponse,
    ): Promise<void> {
        for (const [name, value] of Object.entries(CORS)) {
            response.setHeader(name, value)
        }
        const json = (
            status: number,
            body: unknown,
            type = 'application/json',
        ) => {
            response.writeHead(status, { 'Content-Type': type })
            response.end(JSON.stringify(body))
        }
        if (request.method === 'OPTIONS') {
            response.writeHead(204).end()

            return
        }
        const { pathname, searchParams } = new URL(request.url ?? '/', url)
        const text = await bodyOf(request)
        if (pathname === '/favicon.ico') {
            // A browser asks for it at the sign-in, without a token.
            response.writeHead(204).end()
        } else if (
            pathname.startsWith('/.well-known/oauth-authorization-server')
        ) {
            json(200, oauth.metadata)
        } else if (pathname === '/oauth/register') {
            json(201, { client_id: 'mock-client', ...JSON.parse(text) })
        } else if (pathname === '/oauth/authorize') {
            const page = oauth.page(searchParams)
            if (page !== null && 'to' in page) {
                response.writeHead(302, { Location: page.to }).end()
            } else {
                response.writeHead(page === null ? 400 : 200, {
                    'Content-Type': 'text/html; charset=utf-8',
                })
                response.end(
                    page?.html ??
                        'The mock only signs in to apps on this computer.',
                )
            }
        } else if (pathname === '/oauth/token') {
            const { status, body } = oauth.token(new URLSearchParams(text))
            json(status, body)
        } else if (pathname === '/oauth/revoke') {
            oauth.revoke(new URLSearchParams(text).get('token'))
            response.writeHead(200).end()
        } else {
            const given = request.headers['x-request-id']
            const id = typeof given === 'string' ? given : randomUUID()
            response.setHeader('X-Request-Id', id)
            try {
                const { status, body, headers } = pathname.startsWith('/mock/')
                    ? controlled(request.method, pathname, text)
                    : pathname.startsWith('/webhook/')
                      ? taken(request.method, pathname, text)
                      : await called(request, { pathname, searchParams, text })
                for (const [name, value] of Object.entries(headers)) {
                    response.setHeader(name, value)
                }
                json(status, body)
            } catch (error) {
                if (!(error instanceof Problem)) {
                    throw error
                }
                for (const [name, value] of Object.entries(error.headers)) {
                    response.setHeader(name, value)
                }
                json(error.status, error.body(id), 'application/problem+json')
            }
        }
    }

    /** What only the mock has: its scenarios, without a token. */
    function controlled(
        method: string | undefined,
        pathname: string,
        text: string,
    ) {
        const answered = () => ({
            status: 200,
            headers: {},
            body: {
                current: current().name,
                now: new Date(now()).toISOString(),
                scenarios: SCENARIOS,
            },
        })
        const isWrite = method === 'PUT' || method === 'POST'
        if (pathname === '/mock/scenarios' && method === 'GET') {
            return answered()
        }
        if (pathname === '/mock/scenario' && isWrite) {
            const { name } = objectIn(text)
            if (!SCENARIOS.some(one => one.name === name)) {
                const known = SCENARIOS.map(one => one.name).join(', ')
                throw new Problem(
                    422,
                    'validation_failed',
                    `There is no scenario "${String(name)}", only ${known}.`,
                    { errors: [{ field: 'name', message: 'It is unknown.' }] },
                )
            }
            play(String(name))

            return answered()
        }
        if (pathname === '/mock/reset' && isWrite) {
            scene.reset()

            return answered()
        }
        throw new Problem(
            404,
            'not_found',
            'The mock has GET /mock/scenarios, PUT /mock/scenario and POST /mock/reset.',
        )
    }

    /** A signal, as TradingView sends it to the address of a webhook. */
    function taken(method: string | undefined, pathname: string, text: string) {
        const [, , id, secret = ''] = pathname.split('/')
        const { automation } = scene.world
        const strategy = automation.strategies.find(
            one => one.webhook.id === id,
        )
        if (method !== 'POST' || strategy === undefined) {
            throw new Problem(404, 'not_found', 'There is no such webhook.')
        }
        const payload = objectIn(text)
        if (automation.webhookUrl(strategy).endsWith(`/${secret}`)) {
            automation.take(strategy, payload, 'trading_view')
        } else {
            automation.refuse(strategy, payload)
        }

        return { status: 200, headers: {}, body: { success: true } }
    }

    async function called(
        request: IncomingMessage,
        {
            pathname,
            searchParams,
            text,
        }: { pathname: string; searchParams: URLSearchParams; text: string },
    ) {
        const { method = 'GET', headers } = request
        const [scheme, token] = headers.authorization?.split(' ') ?? []
        if (scheme === undefined) {
            throw signedOut('authentication_required', 'There is no token.')
        }
        const signedIn = oauth.signedIn(token ?? '')
        const isOver = token === TOKEN && isSignedOut()
        if (signedIn === null || isOver) {
            throw signedOut('invalid_token', 'The token is not valid.')
        }
        const limits = await scene.pass()
        if (text.length > MOST_BODY) {
            throw new Problem(413, 'payload_too_large', 'The body is too big.')
        }
        const type = headers['content-type']
        if (text !== '' && type !== undefined && !type.includes('json')) {
            throw new Problem(
                415,
                'unsupported_media_type',
                'The body must be JSON.',
            )
        }
        const key = headers['idempotency-key']
        const {
            status,
            body,
            headers: more,
        } = scene.api.call({
            method,
            path: pathname.split('/').slice(2).map(decodeURIComponent),
            query: searchParams,
            text,
            scopes: scene.allowed(signedIn.scopes),
            owner: signedIn.owner,
            key: typeof key === 'string' ? key : undefined,
        })

        return { status, body, headers: { ...limits, ...more } }
    }

    return {
        url,
        token: TOKEN,
        accounts: scene.accounts,
        at,
        addResult: broker => {
            scene.world.analytics.add(at(broker))
            scene.world.analyticsChanged()
        },
        get scenario() {
            return current()
        },
        play,
        reset: () => scene.reset(),
        close: () => close(server, scene.streams),
    }
}

const signedOut = (code: string, message: string): Problem =>
    new Problem(401, code, message, {
        headers: { 'WWW-Authenticate': 'Bearer' },
    })

function objectIn(text: string): Record<string, unknown> {
    try {
        return Object(JSON.parse(text)) as Record<string, unknown>
    } catch {
        throw new Problem(400, 'invalid_json', 'The body is not JSON.')
    }
}

/** So that whoever starts an app can set these, and the app does not have to know. */
const marketOf = ({
    MOCK_FROM: from,
    MOCK_SPEED: speed,
    MOCK_HOURS: hours,
    MOCK_RECORDINGS: file,
}: NodeJS.ProcessEnv): Market => ({
    ...(from && { from }),
    ...(speed && { speed: Number(speed) }),
    ...(hours && { hours: hours as 'always' | 'real' }),
    ...(file && { recordings: JSON.parse(readFileSync(file, 'utf8')) }),
})

const close = (server: Server, streams: MockStreams): Promise<void> =>
    new Promise(resolve => {
        streams.close()
        server.close(() => resolve())
        server.closeAllConnections()
    })

async function bodyOf(request: IncomingMessage): Promise<string> {
    let body = ''
    for await (const part of request) {
        body += part
    }

    return body
}
