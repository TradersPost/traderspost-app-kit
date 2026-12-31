// The sign-in of an app: TradersPost opens in the browser of the phone, and comes back to the app.
import { patientFetch, Store } from '@traderspost/accounts'
import {
    createClient,
    OAuthError,
    type Scope,
    type TradersPostClient,
} from '@traderspost/sdk'
import { Session, SignedOutError, tradeScopes } from '@traderspost/sign-in'
import * as Linking from 'expo-linking'
import * as WebBrowser from 'expo-web-browser'
import { Platform } from 'react-native'
import { keychain } from './keychain'

export { keychain }

/** Whether somebody is signed in, and the client of the SDK for them. It changes when somebody signs in or out. */
export class AppSignIn extends Store {
    readonly client: TradersPostClient
    #session: Session
    #back: string

    constructor({
        api,
        appName,
        scheme,
    }: {
        /** The address of the API. */
        api: string
        /** What TradersPost calls your app where the person allows it. */
        appName: string
        /** The `scheme` in your `app.json`. It has to be one that only your app has. */
        scheme: string
    }) {
        super()
        // Where TradersPost sends the person back to.
        this.#back =
            Platform.OS === 'web'
                ? Linking.createURL('/')
                : `${scheme}://signed-in`
        this.#session = new Session({
            api,
            appName,
            tab: keychain,
            browser: keychain,
        })
        this.client = createClient({
            baseUrl: api,
            fetch: patientFetch,
            tokenProvider: () => this.token(),
            onResponse: ({ status }) => {
                if (status === 401) {
                    // The sign-in was ended somewhere else, as in the account settings.
                    this.#session.forget()
                    this.changed()
                }
            },
        })
    }

    get isSignedIn(): boolean {
        return this.#session.isSignedIn
    }

    /** Another one for each sign-in: a `key` for what belongs to one person. */
    get id() {
        return this.#session.id
    }

    get scopes(): Scope[] {
        return this.#session.scopes
    }

    token = async (): Promise<string> => {
        try {
            return await this.#session.token()
        } catch (error) {
            if (error instanceof SignedOutError) {
                this.changed()
            }
            throw error
        }
    }

    /** Asks for paper trading, and for real money only with `hasLive`. Gives what went wrong, or empty. */
    start = async (
        hasLive = false,
        scopes: Scope[] = tradeScopes(hasLive),
    ): Promise<string> => {
        try {
            const url = await this.#session.start(this.#back, scopes)
            if (Platform.OS === 'web') {
                // The page goes there, and `cameBack` goes on.
                location.assign(url)

                return await new Promise(() => {})
            }
            const answer = await WebBrowser.openAuthSessionAsync(
                url,
                this.#back,
            )

            // Without an answer the person closed the browser.
            if (answer.type === 'success') {
                await this.#session.finish(answer.url)
                this.changed()
            }

            return ''
        } catch (error) {
            return whyNot(error)
        }
    }

    /** In a browser: ends the sign-in when the page was opened by TradersPost with the answer. Elsewhere it does nothing. */
    cameBack = async (): Promise<string> => {
        if (
            Platform.OS !== 'web' ||
            !/[?&](code|error)=/.test(location.search)
        ) {
            return ''
        }
        const why = await this.#session
            .finish(location.href)
            .then(() => '', whyNot)
        // The answer counts once, so it goes out of the address. The sign-in stays in the tab.
        if (why === '') {
            location.replace(location.pathname)
        }

        return why
    }

    end = async (): Promise<void> => {
        const ending = this.#session.end()
        this.changed()
        await ending
    }
}

function whyNot(error: unknown): string {
    if (error instanceof OAuthError && error.code === 'access_denied') {
        return 'You did not allow access, so nothing was connected.'
    }
    console.warn(error instanceof Error ? error.name : 'No answer')

    return 'The sign-in did not finish. Try again.'
}
