import type { Signals } from '@traderspost/accounts'
import { DialogTitle } from '@traderspost/ui/dialog'
import { Settings2Icon } from 'lucide-react'
import { type ReactNode, useState } from 'react'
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
    const [isOpen, setOpen] = useState(false)
    const close = () => setOpen(false)

    return (
        <>
            <Button
                title="Settings"
                aria-label="Settings"
                aria-haspopup="dialog"
                size="none"
                className="tp:size-8 tp:max-phone:size-9"
                onClick={() => setOpen(true)}
            >
                <Settings2Icon />
            </Button>
            {isOpen && (
                <Dialog isLight className="tp:w-100" onClose={close}>
                    <header className={HEADER}>
                        <DialogTitle className={TITLE}>Settings</DialogTitle>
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
