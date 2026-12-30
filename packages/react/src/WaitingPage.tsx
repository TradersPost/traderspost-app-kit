import type { ReactNode } from 'react'
import { TopBar } from './TopBar.tsx'

/** The page before the accounts are read, or with why they could not be. */
export const WaitingPage = ({
    why,
    logo,
    onSignOut,
}: {
    /** Why the accounts could not be read. Without it they are on their way. */
    why?: string | undefined
    logo?: ReactNode
    onSignOut: () => void
}) => (
    <>
        <TopBar
            logo={logo}
            onSignOut={onSignOut}
            {...(why === undefined
                ? { status: 'Connecting', kind: 'wait' }
                : { status: 'No data', kind: '' })}
        />
        <main className="tp-waiting">
            {why === undefined ? (
                <p aria-busy>Reading your accounts</p>
            ) : (
                <div role="alert">
                    <h1>Your accounts could not be loaded</h1>
                    <p>{why}</p>
                    <button type="button" onClick={() => location.reload()}>
                        Try again
                    </button>
                </div>
            )}
        </main>
    </>
)
