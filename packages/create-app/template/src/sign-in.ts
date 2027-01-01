import { SignIn, tradeScopes } from '@traderspost/sign-in'

/** The name of your app. People see it here, and when they allow it at TradersPost. */
export const APP_NAME = 'My trading app'

/** It asks to trade in paper accounts only: `true` asks for real money too, which has to be the choice of the person. */
const scopes = tradeScopes(false)

export const signIn = new SignIn({
    appName: APP_NAME,
    api: import.meta.env.VITE_TRADERSPOST_API,
    scopes,
})

/** Goes to TradersPost. */
export const goToSignIn = (): Promise<void> => signIn.start(scopes)
