import { Store } from '@traderspost/accounts'

export type ThemeChoice = 'dark' | 'light' | 'system'

const isChoice = (one: unknown): one is ThemeChoice =>
    one === 'dark' || one === 'light' || one === 'system'

/**
 * Whether the page is dark or light, which this browser remembers. It sets `data-theme` on `<html>`, and `theme.css` has the colors of both.
 * `system` follows the device. Make it before anything is drawn.
 */
export class Theme extends Store {
    choice: ThemeChoice
    #key: string
    #device = matchMedia('(prefers-color-scheme: light)')

    constructor({
        start = 'dark',
        key = 'traderspost-theme',
    }: { start?: ThemeChoice; key?: string } = {}) {
        super()
        this.#key = key
        this.choice = start
        try {
            const kept = localStorage.getItem(key)
            if (isChoice(kept)) {
                this.choice = kept
            }
        } catch {
            // The browser does not allow it.
        }
        this.#device.addEventListener('change', () => this.#show())
        this.#show()
    }

    get isLight(): boolean {
        return (
            this.choice === 'light' ||
            (this.choice === 'system' && this.#device.matches)
        )
    }

    choose(choice: ThemeChoice): void {
        this.choice = choice
        try {
            localStorage.setItem(this.#key, choice)
        } catch {
            // It holds until the page is closed.
        }
        this.#show()
    }

    #show(): void {
        document.documentElement.dataset.theme = this.isLight ? 'light' : 'dark'
        this.changed()
    }
}
