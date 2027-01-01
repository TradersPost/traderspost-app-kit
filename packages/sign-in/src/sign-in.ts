// The sign-in of a page in the browser. It lasts as long as the tab: another tab signs in for itself.

import { type ClientOptions, OAuthError, type Scope } from '@traderspost/sdk'
import { reasonOf, Session, SignedOutError } from './session.ts'

/** How long a page that was reloaded has to let go of the sign-in. */
const HAND_OVER_MS = 1_000

const API = 'https://api.traderspost.io'

export interface SignInOptions {
    /** The name of your app. The person sees it when TradersPost asks to allow it, and later in their account. */
    appName: string
    /** The API to sign in to. Default: TradersPost itself. */
    api?: string | undefined
    /** The address of your app, that TradersPost sends the person back to. Default: the top of this site. */
    home?: string | undefined
    /**
     * What your app asks for when somebody else opens it to sign in: an address with `?iss=` and the API starts the sign-in at once. That is the
     * third-party login of OpenID Connect. Without these it waits for the person.
     */
    scopes?: Scope[] | undefined
    /** Called when the sign-in ended by itself, as when it was ended in the account settings. Default: loads the page again. */
    onEnded?: (() => void) | undefined
}

/** How a sign-in went that the person just came back from: `refused` when they did not allow it. Null when they did not come from one. */
export type Resumed = 'signed-in' | 'refused' | 'failed' | null

export class SignIn {
    readonly #session: Session
    readonly #api: string
    readonly #home: string
    /** Where what the address asked for is kept while the person is at TradersPost. */
    readonly #link: string
    readonly #scopes: Scope[] | undefined
    readonly #onEnded: () => void
    #isResumed = false
    #hasEnded = false

    constructor({
        appName,
        api = API,
        home = '/',
        scopes,
        onEnded,
    }: SignInOptions) {
        this.#session = new Session({
            api,
            appName,
            tab: sessionStorage,
            browser: localStorage,
        })
        this.#api = api
        this.#home = new URL(home, location.origin).href
        this.#link = `traderspost link ${appName}`
        this.#scopes = scopes
        this.#onEnded = onEnded ?? (() => location.reload())
    }

    get isSignedIn(): boolean {
        return this.#resumed.isSignedIn
    }

    /** What the person allowed, which can be less than was asked for. */
    get scopes(): Scope[] {
        return this.#resumed.scopes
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
                    // The sign-in was ended somewhere else, as in the account settings.
                    this.#ended()
                }
            },
        }
    }

    /** Call it once when the page loads, before anything else: it finishes a sign-in, or takes up the one of this tab. */
    async resume(): Promise<Resumed> {
        const asked = new URLSearchParams(location.search)
        const isAnswer =
            asked.has('state') && (asked.has('code') || asked.has('error'))
        // Only for the API this app uses anyway, so that no link can send the person to another one.
        const isSentToSignIn =
            !isAnswer &&
            this.#scopes !== undefined &&
            isSameOrigin(asked.get('iss'), this.#api)
        if (isSentToSignIn) {
            // Once: a page that is loaded again, or comes back refused, does not start over.
            const rest = new URL(location.href)
            rest.searchParams.delete('iss')
            history.replaceState(null, '', rest)
        }
        const result = isAnswer ? await this.#finish(location.href) : null
        if (this.#session.isSignedIn && !(await isOnlyHere(this.#session.id))) {
            // A tab that was duplicated has a copy. Renewing it in both would end it.
            this.#session.forget()
        }
        this.#isResumed = true
        if (isSentToSignIn && !this.#session.isSignedIn) {
            try {
                await this.start(this.#scopes ?? [])

                // The page is on its way out. Showing it would only flicker.
                return await new Promise(() => {})
            } catch (error) {
                console.error(`The sign-in did not start: ${reasonOf(error)}`)

                return 'failed'
            }
        }

        return result
    }

    /** Goes to TradersPost, where the person signs in and allows this app to use their account. */
    async start(scopes: Scope[]): Promise<void> {
        const url = await this.#session.start(this.#home, scopes)
        sessionStorage.setItem(
            this.#link,
            `${location.pathname}${location.search}${location.hash}`,
        )
        location.assign(url)
    }

    /** Signs out, here and at TradersPost, and goes to the start of the app. */
    async end(): Promise<void> {
        await this.#session.end()
        location.assign(this.#home)
    }

    /** The access token for a call of your own. The client of the SDK gets it by itself. */
    async token(): Promise<string> {
        try {
            return await this.#resumed.token()
        } catch (error) {
            if (error instanceof SignedOutError) {
                this.#ended()
            }
            throw error
        }
    }

    async #finish(answer: string): Promise<Resumed> {
        // The code goes out of the address and the history, and what was linked comes back.
        history.replaceState(
            null,
            '',
            sessionStorage.getItem(this.#link) ?? this.#home,
        )
        sessionStorage.removeItem(this.#link)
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

    #ended(): void {
        this.#session.forget()
        // Calls that come together end together.
        if (!this.#hasEnded) {
            this.#hasEnded = true
            this.#onEnded()
        }
    }

    /** Only after `resume()` is it known that no other tab has the same sign-in. */
    get #resumed(): Session {
        if (!this.#isResumed) {
            throw new Error('Wait for resume() of the sign-in first.')
        }

        return this.#session
    }
}

const isSameOrigin = (issuer: string | null, api: string): boolean =>
    issuer !== null &&
    URL.canParse(issuer) &&
    new URL(issuer).origin === new URL(api).origin

/** Holds the sign-in for as long as this page is open. */
const isOnlyHere = (id: string): Promise<boolean> =>
    new Promise(resolve => {
        navigator.locks
            .request(
                `traderspost ${id}`,
                { signal: AbortSignal.timeout(HAND_OVER_MS) },
                () => {
                    resolve(true)

                    return new Promise(() => {})
                },
            )
            .catch(() => resolve(false))
    })
