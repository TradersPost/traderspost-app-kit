import type { ReactNode } from 'react'
import { Button } from './Button.tsx'
import { Logo } from './Logo.tsx'

/** How the page stands, as `live`, `wait` while it is on its way or not all of it is live, or empty. */
export const StatusLight = ({ text, kind }: { text: string; kind: string }) => (
    <output id="status" className="tp-status" data-kind={kind}>
        {text}
    </output>
)

/** Only the sign where there is little room. */
const BarLogo = () => (
    <>
        <Logo className="tp-brand-words" />
        <Logo className="tp-brand-icon" isIcon />
    </>
)

/** The top of a page: the logo, what you put in it, how it stands, `end` as a `SettingsButton`, and the way out. */
export const TopBar = ({
    children,
    logo = <BarLogo />,
    status,
    kind,
    end,
    onSignOut,
}: {
    children?: ReactNode
    logo?: ReactNode
    status: string
    kind: string
    end?: ReactNode
    onSignOut: () => void
}) => (
    <header className="tp-bar">
        {logo}
        {children}
        <div className="tp-bar-end">
            <StatusLight text={status} kind={kind} />
            {end}
            <Button look="link" onClick={onSignOut}>
                Sign out
            </Button>
        </div>
    </header>
)
