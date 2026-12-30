import type { Account, Instrument } from './accounts.ts'
import { Store } from './store.ts'

/** How long the person has to type on before it is searched. */
const PAUSE_MS = 120

type Find = (text: string, account: Account) => Promise<Instrument[]>

/** What a box to search symbols in does: suggestions while typing, the keys, and Enter that is faster than the suggestions. */
export class SymbolBox extends Store {
    /** What is typed, or null while the box shows the symbol it had. */
    typed: string | null = null
    /** The suggestions, or null while the list is closed. */
    rows: Instrument[] | null = null
    /** The suggestion the keyboard is at. */
    active = 0
    /** Where to search. Set it again with another account. */
    account: Account
    /** That of a `SymbolSearch`. */
    find: Find
    /** Whether the rows are for what was typed before. */
    #isOld = false
    #asked = 0
    #timer: ReturnType<typeof setTimeout> | undefined

    constructor(account: Account, find: Find) {
        super()
        this.account = account
        this.find = find
    }

    /** The person went into the box. */
    open(): void {
        this.#suggest('')
    }

    type(text: string): void {
        clearTimeout(this.#timer)
        // What is on its way is for what was typed before.
        this.#asked++
        this.typed = text
        this.#isOld = true
        this.changed()
        this.#timer = setTimeout(() => this.#suggest(text), PAUSE_MS)
    }

    /** To the next suggestion with 1, and to the one before with -1. */
    move(step: 1 | -1): void {
        const count = this.#isOld ? 0 : (this.rows?.length ?? 0)
        if (count > 0) {
            this.active = (this.active + step + count) % count
            this.changed()
        }
    }

    /** The suggestion that Enter takes, or null when there is none. It waits for the suggestions when the person typed faster than they came. `shown` is the symbol the box has while nothing is typed. */
    async take(shown: string): Promise<Instrument | null> {
        clearTimeout(this.#timer)
        const row = this.#isOld ? undefined : this.rows?.[this.active]

        return row ?? (await this.#suggest(this.typed ?? shown))[0] ?? null
    }

    /** The person left the box. */
    close(): void {
        clearTimeout(this.#timer)
        this.#asked++
        this.rows = null
        this.typed = null
        this.changed()
    }

    async #suggest(text: string): Promise<Instrument[]> {
        const mine = ++this.#asked
        try {
            const rows = await this.find(text, this.account)
            if (mine === this.#asked) {
                this.rows = rows
                this.active = 0
                this.#isOld = false
                this.changed()
            }

            return rows
        } catch (error) {
            console.error(error)

            return []
        }
    }
}
