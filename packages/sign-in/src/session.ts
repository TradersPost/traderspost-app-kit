// A sign-in to TradersPost: OAuth with PKCE, by an app without a secret that registers itself.

import {
    OAuth,
    OAuthError,
    parseCallback,
    type Scope,
    TokenSet,
    TradersPostError,
    withMetadata,
} from '@traderspost/sdk'

/** An access token lasts an hour. It is renewed this long before it ends. */
const RENEW_BEFORE_MS = 60_000

/** TradersPost deletes an app that nobody signed in to for 30 days, and refuses its ID from then on. */
const REGISTERED_FOR_MS = 29 * 24 * 60 * 60 * 1000

/** A token set hides its tokens when it is written as JSON, so its parts are written one by one. */
interface Stored {
    /** Of this sign-in, to know a copy of it by. */
    id: string
    clientId: string
    accessToken: string
    refreshToken: string
    expiresAt?: string | undefined
    scopes: Scope[]
}

/** What is kept while the person is at TradersPost. */
interface Pending {
    state: string
    codeVerifier: string
    clientId: string
    redirectUri: string
    issuer: string
}

/** This app in this browser, as TradersPost knows it. */
interface Registered {
    clientId: string
    /** Where it may send people back to. */
    address: string
    /** When it was made or last signed in to. */
    usedAt: number
}

/** A place for texts, as `sessionStorage` is. On a phone it is one that nobody else can read. */
export type KeyStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface SessionOptions {
    api: string
    appName: string
    /** Forgets when the tab closes, and has the tokens. */
    tab: KeyStore
    /** Stays, and only has the ID of the app. */
    browser: KeyStore
}

/** There is nobody signed in, or the sign-in ended. */
export class SignedOutError extends Error {
    override name = 'SignedOutError'
}

export class Session {
    readonly #api: string
    readonly #appName: string
    readonly #tab: KeyStore
    readonly #browser: KeyStore
    #id = ''
    #clientId = ''
    #tokens: TokenSet | null = null
    /** The refresh token that was never sent. Sending one twice ends the whole sign-in. */
    #unsent = ''
    #renewing: Promise<string> | null = null

    constructor({ api, appName, tab, browser }: SessionOptions) {
        this.#api = api
        this.#appName = appName
        this.#tab = tab
        this.#browser = browser
        const stored = read<Stored>(tab, this.#key('sign-in'))
        if (stored !== null) {
            this.#id = stored.id
            this.#clientId = stored.clientId
            this.#keep(
                new TokenSet({
                    accessToken: stored.accessToken,
                    refreshToken: stored.refreshToken,
                    scopes: stored.scopes,
                    expiresAt:
                        stored.expiresAt === undefined
                            ? undefined
                            : new Date(stored.expiresAt),
                }),
            )
        }
    }

    get id(): string {
        return this.#id
    }

    get isSignedIn(): boolean {
        return this.#tokens !== null
    }

    get scopes(): Scope[] {
        return this.#tokens?.scopes ?? []
    }

    /** Starts a sign-in and gives the page of TradersPost to send the person to. */
    async start(home: string, scopes: Scope[]): Promise<string> {
        // Written the way it is registered: TradersPost takes an address with and without the last slash for two.
        const redirectUri = new URL(home).href
        const metadata = await new OAuth({ baseUrl: this.#api }).discover()
        const clientId = await this.#register(redirectUri)
        const { url, state, codeVerifier } = await new OAuth(
            withMetadata({ baseUrl: this.#api, clientId }, metadata),
        ).newAuthorizationRequest({ redirectUri, scopes })
        const pending: Pending = {
            state,
            codeVerifier,
            clientId,
            redirectUri,
            issuer: metadata.issuer,
        }
        this.#tab.setItem(this.#key('pending'), JSON.stringify(pending))

        return url
    }

    /** Takes the answer the browser came back with. The code in it works once, so it is never sent again. */
    async finish(callbackUrl: string): Promise<void> {
        const pending = read<Pending>(this.#tab, this.#key('pending'))
        this.#tab.removeItem(this.#key('pending'))
        if (pending === null) {
            throw new SignedOutError('This sign-in is over. Start it again.')
        }
        const { state, codeVerifier, clientId, redirectUri, issuer } = pending
        const code = parseCallback(callbackUrl, state, issuer)
        const tokens = await this.#oauth(clientId).exchange({
            code,
            redirectUri,
            codeVerifier,
        })
        const before = { token: this.#unsent, clientId: this.#clientId }
        this.#id = crypto.randomUUID()
        this.#clientId = clientId
        this.#keep(tokens)
        this.#store()
        this.#registered(clientId, redirectUri)
        if (before.token !== '') {
            // The sign-in this one takes the place of.
            await this.#revoke(before.token, before.clientId)
        }
    }

    /** The access token for a call to the API, renewed when it is about to end. */
    async token(): Promise<string> {
        if (this.#tokens === null) {
            throw new SignedOutError('Sign in to TradersPost.')
        }
        if (!this.#tokens.expired(RENEW_BEFORE_MS)) {
            return this.#tokens.accessToken
        }
        // Calls that come together wait for the same renewal.
        this.#renewing ??= this.#renew().finally(() => {
            this.#renewing = null
        })

        return this.#renewing
    }

    /** Ends the sign-in at TradersPost too, its access tokens and live streams with it. */
    async end(): Promise<void> {
        await this.#renewing?.catch(() => undefined)
        const token = this.#unsent || this.#tokens?.accessToken
        this.forget()
        if (token) {
            await this.#revoke(token, this.#clientId)
        }
    }

    /** Forgets the sign-in in this tab only: TradersPost ended it, or it belongs to another tab. */
    forget(): void {
        this.#tokens = null
        this.#unsent = ''
        this.#store()
    }

    async #renew(): Promise<string> {
        const spent = this.#unsent
        if (spent === '') {
            this.forget()
            throw new SignedOutError('Your sign-in has ended. Sign in again.')
        }
        // Gone from here and from the tab before it is sent, so that nothing can send it twice.
        this.#unsent = ''
        this.#store()
        try {
            const tokens = await this.#oauth(this.#clientId).refresh({
                refreshToken: spent,
            })
            this.#keep(tokens)
            this.#store()

            return tokens.accessToken
        } catch (error) {
            console.error(`The sign-in was not renewed: ${reasonOf(error)}`)
            if (error instanceof OAuthError && error.retryable) {
                // Too many requests: this answer did not spend it.
                this.#unsent = spent
                this.#store()
                throw error
            }
            this.forget()
            throw new SignedOutError('Your sign-in has ended. Sign in again.')
        }
    }

    /** The ID of this app. Each browser is an app of its own at TradersPost, made once. */
    async #register(redirectUri: string): Promise<string> {
        const address = addressOf(redirectUri)
        const known = read<Registered>(this.#browser, this.#key('client'))
        if (
            known?.address === address &&
            Date.now() - known.usedAt < REGISTERED_FOR_MS
        ) {
            return known.clientId
        }
        const { clientId } = await new OAuth({ baseUrl: this.#api }).register({
            name: this.#appName,
            redirectUris: [address],
        })
        this.#registered(clientId, redirectUri)

        return clientId
    }

    #registered(clientId: string, redirectUri: string): void {
        const registered: Registered = {
            clientId,
            address: addressOf(redirectUri),
            usedAt: Date.now(),
        }
        this.#browser.setItem(this.#key('client'), JSON.stringify(registered))
    }

    async #revoke(token: string, clientId: string): Promise<void> {
        await this.#oauth(clientId)
            .revoke(token)
            .catch((error: unknown) =>
                console.error(
                    `TradersPost did not end the sign-in: ${reasonOf(error)}`,
                ),
            )
    }

    #oauth(clientId: string): OAuth {
        return new OAuth({ baseUrl: this.#api, clientId })
    }

    #keep(tokens: TokenSet): void {
        this.#tokens = tokens
        this.#unsent = tokens.refreshToken
    }

    #store(): void {
        const key = this.#key('sign-in')
        if (this.#tokens === null) {
            this.#tab.removeItem(key)

            return
        }
        const stored: Stored = {
            id: this.#id,
            clientId: this.#clientId,
            accessToken: this.#tokens.accessToken,
            refreshToken: this.#unsent,
            expiresAt: this.#tokens.expiresAt?.toISOString(),
            scopes: this.#tokens.scopes,
        }
        this.#tab.setItem(key, JSON.stringify(stored))
    }

    /** Several apps can share an address, as on a computer or under the pages of one owner. */
    #key(what: 'sign-in' | 'pending' | 'client'): string {
        return `traderspost ${what} ${this.#appName} ${this.#api}`
    }
}

/** What went wrong, without what was sent: that has tokens in it. */
export function reasonOf(error: unknown): string {
    return error instanceof TradersPostError || error instanceof SignedOutError
        ? error.message
        : 'No answer came back.'
}

/** On this computer the port can change, and TradersPost allows any. */
function addressOf(redirectUri: string): string {
    const address = new URL(redirectUri)
    if (['127.0.0.1', '[::1]', 'localhost'].includes(address.hostname)) {
        address.port = ''
    }

    return address.href
}

function read<T>(storage: KeyStore, key: string): T | null {
    const value = storage.getItem(key)

    return value === null ? null : (JSON.parse(value) as T)
}
