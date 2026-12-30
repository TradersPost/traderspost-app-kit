import type { Signals } from '@traderspost/accounts'
import { type ReactNode, useId, useState } from 'react'
import { Button, CloseButton } from './Button.tsx'
import { Dialog } from './Dialog.tsx'
import { HEADER, PART, TITLE } from './looks.ts'
import { SignalSettings } from './SignalToasts.tsx'
import { ThemeSwitch } from './ThemeSwitch.tsx'
import type { Theme } from './theme.ts'

/** Opens the settings of the app: its theme, its sounds, and what your app has in `children`. */
export function SettingsButton({
    theme,
    signals,
    children,
}: {
    theme?: Theme
    signals?: Signals
    children?: ReactNode
}) {
    const id = useId()
    const [isOpen, setOpen] = useState(false)
    const close = () => setOpen(false)

    return (
        <>
            <Button
                title="Settings"
                aria-label="Settings"
                aria-haspopup="dialog"
                className="tp:flex-none"
                onClick={() => setOpen(true)}
            >
                <svg
                    viewBox="0 0 16 16"
                    aria-hidden="true"
                    className="tp:block tp:h-5 tp:w-4 tp:fill-none tp:stroke-current tp:stroke-[1.5] tp:[stroke-linecap:round]"
                >
                    <path d="M2 4.5h6M12 4.5h2M2 11.5h2M8 11.5h6" />
                    <circle cx="10" cy="4.5" r="2" />
                    <circle cx="6" cy="11.5" r="2" />
                </svg>
            </Button>
            {isOpen && (
                <Dialog
                    isLight
                    aria-labelledby={id}
                    className="tp:max-w-100"
                    onClose={close}
                >
                    <header className={HEADER}>
                        <h2 id={id} className={TITLE}>
                            Settings
                        </h2>
                        <CloseButton
                            label="Close the settings"
                            onClick={close}
                        />
                    </header>
                    {theme !== undefined && (
                        <>
                            <h3 className={PART}>Theme</h3>
                            <ThemeSwitch theme={theme} />
                        </>
                    )}
                    {signals !== undefined && (
                        <>
                            <h3 className={PART}>Tell me</h3>
                            <SignalSettings signals={signals} />
                        </>
                    )}
                    {children}
                </Dialog>
            )}
        </>
    )
}
