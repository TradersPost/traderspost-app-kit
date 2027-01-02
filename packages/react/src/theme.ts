import { onStored, readStored, Store, writeStored } from '@traderspost/accounts'

export type ThemeChoice = 'dark' | 'light' | 'system'

const isChoice = (one: unknown): one is ThemeChoice =>
    one === 'dark' || one === 'light' || one === 'system'

/**
 * Whether the page is dark or light, which is remembered. It sets `data-theme` and the class `dark` on `<html>`, and `theme.css` of `@traderspost/ui` has the colors of both.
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
        const read = () => {
            const kept = readStored(key)
            this.choice = isChoice(kept) ? kept : start
        }
        read()
        onStored(key, () => {
            read()
            this.#show()
        })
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
        writeStored(this.#key, choice)
        this.#show()
    }

    #show(): void {
        const { dataset, classList } = document.documentElement
        dataset.theme = this.isLight ? 'light' : 'dark'
        // What the components of shadcn/ui go by that an app added itself.
        classList.toggle('dark', !this.isLight)
        this.changed()
    }
}
