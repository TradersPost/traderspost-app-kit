import { Segments } from './Field.tsx'
import type { Theme, ThemeChoice } from './theme.ts'
import { useStore } from './use-store.ts'

const CHOICES = [
    ['dark', 'Dark'],
    ['light', 'Light'],
    ['system', 'Auto'],
] as const

/** Dark, light, or as the device is. */
export function ThemeSwitch({ theme }: { theme: Theme }) {
    useStore(theme)

    return (
        <Segments
            label="Theme"
            name="theme"
            value={theme.choice}
            options={CHOICES}
            onChoose={one => theme.choose(one as ThemeChoice)}
        />
    )
}
