// The sign-in of a program on a computer: a script, a bot or a desktop app. It happens in the browser of the person, and the program never sees
// their password.

import { spawn } from 'node:child_process'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { type ClientOptions, OAuthError, type Scope } from '@traderspost/sdk'
import { keychain } from './keychain.ts'
import { type KeyStore, reasonOf, Session } from './session.ts'

const API = 'https://api.traderspost.io'

/** After this the person has to start again. */
const WAIT_MS = 10 * 60_000

export interface ProgramSignInOptions {
    /** The name of your program. The person sees it when TradersPost asks to allow it, and later in their account. */
    appName: string
    /** The API to sign in to. Default: TradersPost itself. */
    api?: string | undefined
    /** Where the sign-in is kept. Default: the keychain of the Mac. Elsewhere it has to be given. */
    store?: KeyStore | undefined
    /** Shows the person a page. Default: opens it in their browser. */
    open?: ((url: string) => unknown) | undefined
}

/** How a sign-in went: `refused` when the person did not allow it, `failed` when nobody came back or something went wrong. */
export type SignInResult = 'signed-in' | 'refused' | 'failed'

export class ProgramSignIn {
    readonly #api: string
    readonly #appName: string
    readonly #session: Session
    readonly #open: (url: string) => unknown
    #cancel: () => void = () => {}

    constructor({
        appName,
        api = API,
        store = keychain(),
        open = openInBrowser,
    }: ProgramSignInOptions) {
        this.#api = api
        this.#appName = appName
        this.#open = open
        this.#session = new Session({
            api,
            appName,
            tab: store,
            browser: store,
        })
    }

    get isSignedIn(): boolean {
        return this.#session.isSignedIn
    }

    /** What the person allowed, which can be less than was asked for. */
    get scopes(): Scope[] {
        return this.#session.scopes
    }

    /** For `createClient` of the SDK: calls are made as the person who signed in. */
    get clientOptions(): Required<
        Pick<ClientOptions, 'baseUrl' | 'tokenProvider' | 'onResponse'>
    > {
        return {
            baseUrl: this.#api,
            tokenProvider: () => this.token(),
            onResponse: ({ status }) => {
                if (status === 401) {
                    // It was ended somewhere else, as in the account settings.
                    this.forget()
                }
            },
        }
    }

    /** The access token for a call of your own. The client of the SDK gets it by itself. */
    token(): Promise<string> {
        return this.#session.token()
    }

    /** Opens TradersPost in the browser, and waits until the person comes back from there. */
    async start(scopes: Scope[]): Promise<SignInResult> {
        this.cancel()
        const { promise, resolve } = Promise.withResolvers<SignInResult>()
        let state: string | null = null
        let home = ''
        const server = createServer((request, response) => {
            const url = new URL(request.url ?? '/', home)
            // Any page can send a request here. Only TradersPost knows the state.
            if (
                state === null ||
                request.headers.host !== new URL(home).host ||
                url.pathname !== '/signed-in' ||
                url.searchParams.get('state') !== state
            ) {
                response.writeHead(404).end()

                return
            }
            state = null
            void this.#finish(url.href).then(result => {
                response
                    .writeHead(200, {
                        'Content-Type': 'text/html; charset=utf-8',
                        'Cache-Control': 'no-store',
                        Connection: 'close',
                    })
                    .end(pageOf(result, this.#appName))
                resolve(result)
            })
        })
        home = await listen(server)
        const timer = setTimeout(() => resolve('failed'), WAIT_MS)
        this.#cancel = () => resolve('failed')
        try {
            const url = await this.#session.start(`${home}/signed-in`, scopes)
            state = new URL(url).searchParams.get('state')
            await this.#open(url)

            return await promise
        } finally {
            clearTimeout(timer)
            server.close()
        }
    }

    /** Stops waiting for the person. `start` gives `failed` then. */
    cancel(): void {
        this.#cancel()
    }

    /** Signs out, here and at TradersPost. */
    async end(): Promise<void> {
        this.cancel()
        await this.#session.end()
    }

    /** Forgets the sign-in here only, as when TradersPost ended it. */
    forget(): void {
        this.#session.forget()
    }

    async #finish(answer: string): Promise<SignInResult> {
        try {
            await this.#session.finish(answer)

            return 'signed-in'
        } catch (error) {
            if (error instanceof OAuthError && error.code === 'access_denied') {
                return 'refused'
            }
            console.error(`The sign-in did not finish: ${reasonOf(error)}`)

            return 'failed'
        }
    }
}

/** Only this computer can reach it, at a port that is free. */
async function listen(server: Server): Promise<string> {
    await new Promise<void>((resolve, reject) =>
        server.once('error', reject).listen(0, '127.0.0.1', resolve),
    )

    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

function openInBrowser(url: string): Promise<void> {
    if (!/^https?:\/\//.test(url)) {
        throw new Error(
            'The API gave a page to sign in that is not a web page.',
        )
    }
    const [command, ...args] =
        process.platform === 'darwin'
            ? ['/usr/bin/open', url]
            : process.platform === 'win32'
              ? ['rundll32', 'url.dll,FileProtocolHandler', url]
              : ['xdg-open', url]

    return new Promise((resolve, reject) => {
        const child = spawn(command as string, args, {
            stdio: 'ignore',
            detached: true,
        })
        child.once('spawn', resolve)
        child.once('error', () =>
            reject(
                new Error(
                    'No browser could be opened. Show the address yourself, with `open`.',
                ),
            ),
        )
        child.unref()
    })
}

const SAYS: Record<SignInResult, string> = {
    'signed-in': 'You are signed in.',
    refused: 'You did not allow it.',
    failed: 'The sign-in did not work.',
}

function pageOf(result: SignInResult, appName: string): string {
    const name = appName.replace(
        /[&<>"']/g,
        letter => `&#${letter.charCodeAt(0)};`,
    )

    return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${name}</title>
<style>
body { font: 17px system-ui; display: grid; place-items: center; min-height: 90vh; text-align: center; color-scheme: light dark }
</style>
<p>${SAYS[result]} Go back to ${name}. You can close this page.</p>
</html>`
}
