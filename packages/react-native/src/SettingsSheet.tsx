import { type Signals, VOICES, type Voice } from '@traderspost/accounts'
import type { ReactNode } from 'react'
import { Button } from './Button'
import { Pick } from './fields'
import { Choice, Heading, Toggle } from './parts'
import { Sheet } from './Sheet'
import { type ThemeChoice, theme } from './theme'
import { useStore } from './use-store'

const THEMES: [ThemeChoice, string][] = [
    ['dark', 'Dark'],
    ['light', 'Light'],
    ['system', 'As the device'],
]

/** The theme, the sounds, settings of your own and the way out. */
export function SettingsSheet({
    signals,
    onSignOut,
    onClose,
    children,
}: {
    signals: Signals
    onSignOut?: () => void
    onClose: () => void
    children?: ReactNode
}) {
    useStore(signals)

    return (
        <Sheet title="Settings" onClose={onClose}>
            <Heading>Theme</Heading>
            <Choice
                label="Theme"
                value={theme.choice}
                options={THEMES}
                onChoose={choice => theme.choose(choice)}
            />
            <Heading>Tell me</Heading>
            <Toggle
                label="Sound"
                about="When an order fills or a price is reached, while the app is open"
                isOn={signals.hasSound}
                onChange={isOn => signals.setSound(isOn)}
            />
            <Pick
                label="Voice that says “Order filled”"
                value={signals.voice ?? ''}
                options={[
                    ['', 'None'],
                    ...VOICES.map(({ id, name, about }): [string, string] => [
                        id,
                        `${name} (${about})`,
                    ]),
                ]}
                onChange={voice => signals.setVoice((voice || null) as Voice)}
            />
            {children}
            {onSignOut !== undefined && (
                <Button label="Sign out" look="plain" onPress={onSignOut} />
            )}
        </Sheet>
    )
}
