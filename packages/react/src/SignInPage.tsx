import { type ReactNode, useState } from 'react'
import { BrokerArc } from './BrokerArc.tsx'
import { Button } from './Button.tsx'
import { Check } from './Field.tsx'
import { Logo } from './Logo.tsx'
import { type NotSignedIn, useSignIn } from './use-sign-in.ts'

/** A page that asks to sign in, with your words on it. */
export function SignInPage({
    title,
    lead,
    help,
    footer,
    logo = <Logo />,
    asksForLive = false,
    reason,
    onSignIn,
}: {
    title: ReactNode
    /** What the app does, in a sentence or two. */
    lead: ReactNode
    /** Small, under the button: what the app can and cannot do. */
    help: ReactNode
    footer?: ReactNode
    logo?: ReactNode
    /** Whether the person can choose to trade with real money too. */
    asksForLive?: boolean
    reason: NotSignedIn | null
    /** Goes to TradersPost. `isLive` is what the person chose, and false when they are not asked. */
    onSignIn: (isLive: boolean) => Promise<void>
}) {
    const [isLive, setLive] = useState(false)
    const { isLeaving, why, go } = useSignIn({
        reason,
        onSignIn: () => onSignIn(isLive),
    })

    return (
        <main className="tp-welcome" aria-labelledby="sign-in-title">
            <BrokerArc isDiving={isLeaving} />
            <div className="tp-welcome-logo">{logo}</div>
            <div className="tp-welcome-words">
                <h1 id="sign-in-title">{title}</h1>
                <p className="tp-welcome-lead">{lead}</p>
                <p className="tp-welcome-why" role="alert">
                    {why}
                </p>
                {asksForLive && (
                    <Check
                        label="Also allow trading with real money"
                        className="tp:text-[length:inherit] tp:text-foreground"
                        checked={isLive}
                        onChange={({ target }) => setLive(target.checked)}
                    />
                )}
                <Button
                    look="main"
                    className="tp:h-13 tp:max-phone:h-13 tp:px-7 tp:text-[16px] tp:font-bold"
                    disabled={isLeaving}
                    onClick={go}
                >
                    {isLeaving
                        ? 'Opening TradersPost'
                        : 'Sign in to TradersPost'}
                </Button>
                <p className="tp-welcome-help">{help}</p>
            </div>
            <footer>
                {footer} The brokers are what it connects to, not partners.
            </footer>
        </main>
    )
}
