import { Store } from './store.ts'

const SHOWN_MS = 10_000

/** What was just done, said for a while. What went wrong stays until something else is said. */
export class Notice extends Store {
    text = ''
    isBad = false
    #timer: ReturnType<typeof setTimeout> | undefined

    /** Empty takes it away. */
    say(text: string, isBad = false): void {
        clearTimeout(this.#timer)
        this.text = text
        this.isBad = isBad
        this.changed()
        if (text !== '' && !isBad) {
            this.#timer = setTimeout(() => this.say(''), SHOWN_MS)
        }
    }
}
