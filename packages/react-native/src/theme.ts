// The colors of the App Kit, for a dark app and a light one. `setColors` changes them.
import { readStored, Store, writeStored } from '@traderspost/accounts'
import { Appearance } from 'react-native'

const DARK = {
    page: '#0e141a',
    raised: '#151f27',
    line: '#233644',
    edge: '#3a5468',
    text: '#f3f6f8',
    muted: '#8e9dac',
    accent: '#33a5f2',
    up: '#2bb8a0',
    down: '#ff5d6c',
    wait: '#f0b429',
    button: '#0a74ca',
    buy: '#067a67',
    sell: '#c9283a',
    /** Contracts that are in the money. */
    inMoney: '#1b2b38',
    /** Behind what is open in the menu. */
    glow: '#1d3a52',
}
export type Colors = typeof DARK

const LIGHT: Colors = {
    page: '#ffffff',
    raised: '#f3f6f9',
    line: '#d5dee6',
    edge: '#9db0c0',
    text: '#16212b',
    muted: '#566776',
    accent: '#0a6cbd',
    up: '#067a67',
    down: '#c9283a',
    wait: '#8a5a00',
    button: '#0a74ca',
    buy: '#067a67',
    sell: '#c9283a',
    inMoney: '#e3edf6',
    glow: '#d9e9f8',
}

export type ThemeChoice = 'dark' | 'light' | 'system'
const KEY = 'traderspost-theme'
const isChoice = (one: unknown): one is ThemeChoice =>
    one === 'dark' || one === 'light' || one === 'system'

/** Whether the app is dark or light, which is remembered. `system` goes with the device. */
class Theme extends Store {
    #choice: ThemeChoice | null = null

    /** It is read when it is first asked for, so an app can say before that where it keeps things. */
    get choice(): ThemeChoice {
        if (this.#choice === null) {
            const kept = readStored(KEY)
            this.#set(isChoice(kept) ? kept : 'dark')
            Appearance.addChangeListener(() => this.changed())
        }

        return this.#choice ?? 'dark'
    }

    get isLight(): boolean {
        return this.choice === 'system'
            ? Appearance.getColorScheme() === 'light'
            : this.choice === 'light'
    }

    choose(choice: ThemeChoice): void {
        writeStored(KEY, choice)
        this.#set(choice)
        this.changed()
    }

    /** The keyboard, the tab bar and the questions of the device go along. */
    #set(choice: ThemeChoice): void {
        this.#choice = choice
        Appearance.setColorScheme?.(
            choice === 'system' ? 'unspecified' : choice,
        )
    }
}

export const theme = new Theme()

const colors = { dark: DARK, light: LIGHT }

/** Your own colors, those you do not name stay. Call it before anything is drawn. */
export function setColors(own: {
    dark?: Partial<Colors>
    light?: Partial<Colors>
}): void {
    colors.dark = { ...colors.dark, ...own.dark }
    colors.light = { ...colors.light, ...own.light }
}

const now = (): Colors => (theme.isLight ? colors.light : colors.dark)

/** The colors of the moment. */
export const C = new Proxy(DARK, {
    get: (_, name) => now()[name as keyof Colors],
}) as Readonly<Colors>

/** Styles with colors: they are made once for each theme. */
export function themed<Styles extends object>(make: () => Styles): Styles {
    const made = new Map<boolean, Styles>()

    return new Proxy({} as Styles, {
        get: (_, name) => {
            const { isLight } = theme
            const styles = made.get(isLight) ?? make()
            made.set(isLight, styles)

            return styles[name as keyof Styles]
        },
    })
}

/** For something good or bad: `up`, `down`, or neither. */
export const colorOf = (way: string | undefined, other: string = C.text) =>
    way === 'up' ? C.up : way === 'down' ? C.down : other
