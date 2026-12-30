import { messageOf } from '@traderspost/accounts'
import { type ReactNode, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import type { NotSignedIn } from './use-sign-in.ts'
import { WaitingPage } from './WaitingPage.tsx'

/** What this needs of a `SignIn` of `@traderspost/sign-in`. */
export interface AppSignIn {
    resume(): Promise<'signed-in' | NotSignedIn | null>
    readonly isSignedIn: boolean
    end(): Promise<void>
}

export interface Opening {
    /** Draws the page. It can be called more than once. */
    show: (page: ReactNode) => void
    /** Whether the person signed in just now, and did not only load the page again. */
    isNew: boolean
}

/**
 * Starts an app: it asks to sign in, or waits for the accounts and shows the page.
 * What `open` throws is told to the person, with a button to try again.
 */
export async function startApp({
    signIn,
    welcome,
    open,
    logo,
    root = document.getElementById('root'),
}: {
    signIn: AppSignIn
    /** The page that asks to sign in. `reason` is why the person is back without being signed in. */
    welcome: (reason: NotSignedIn | null) => ReactNode
    /** Reads what the page needs, and shows it. */
    open: (opening: Opening) => Promise<void>
    logo?: ReactNode
    root?: HTMLElement | null
}): Promise<void> {
    if (location.hostname === 'localhost') {
        // TradersPost sends the person back to the address with numbers.
        location.hostname = '127.0.0.1'

        return
    }
    if (root === null) {
        throw new Error('index.html has no element with the id "root".')
    }
    const page = createRoot(root)
    const show = (shown: ReactNode) =>
        page.render(<StrictMode>{shown}</StrictMode>)
    const wait = (why?: string) =>
        show(
            <WaitingPage
                why={why}
                logo={logo}
                onSignOut={() => signIn.end()}
            />,
        )

    const result = await signIn.resume()
    if (!signIn.isSignedIn) {
        show(welcome(result === 'signed-in' ? null : result))

        return
    }
    wait()
    try {
        await open({ show, isNew: result === 'signed-in' })
    } catch (error) {
        console.error(error)
        wait(messageOf(error))
    }
}
