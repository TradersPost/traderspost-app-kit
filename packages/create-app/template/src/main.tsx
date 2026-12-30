// Asks to sign in, or shows the page.
import { SignInPage, startApp } from '@traderspost/react'
import { openApp } from './app.ts'
import { Page } from './Page.tsx'
import { APP_NAME, goToSignIn, signIn } from './sign-in.ts'

const logo = <strong className="name">{APP_NAME}</strong>

await startApp({
    signIn,
    logo,
    welcome: reason => (
        <SignInPage
            title="Your accounts, your app."
            lead="A chart, your positions and an order form, for every broker TradersPost supports."
            help="It can trade in paper accounts, and only look at live ones."
            logo={logo}
            reason={reason}
            onSignIn={goToSignIn}
        />
    ),
    open: async ({ show }) => show(<Page app={await openApp()} logo={logo} />),
})
