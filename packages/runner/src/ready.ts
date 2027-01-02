// Keeps the way to TradersPost open, so that a signal leaves at once. Node closes a connection that was quiet for four seconds, and opening one takes two
// ways there and back before the signal can go. What is asked for is small. Asking also renews a sign-in that is about to end.
import { MarketAssetClass, type TradersPostClient } from '@traderspost/sdk'

/** How long before the end of a bar it asks, in milliseconds: some moment in between, as the programs of others have the same bars. */
const BEFORE = [1_000, 2_000] as const
/** How often while there is a position, whose stop can fill at any moment. */
const EVERY = 3_000
/** For so long after the last price it goes on. A market that is closed has none. */
const QUIET = 30_000
/** Once for all that send with the same client. */
const ENOUGH = 2_500

const asked = new WeakMap<TradersPostClient, number>()

/** A browser keeps its connections for minutes. */
const isNode = 'process' in globalThis && !('document' in globalThis)

export class Ready {
    #client: TradersPostClient
    #length: number
    #isIn: () => boolean
    #bar = 0
    #heardAt = 0
    #atEnd: ReturnType<typeof setTimeout> | undefined
    #often: ReturnType<typeof setTimeout> | undefined
    #isStopped = false

    constructor(
        client: TradersPostClient,
        /** How long a bar takes. */
        length: number,
        /** Whether a stop can fill at any moment. */
        isIn: () => boolean,
    ) {
        this.#client = client
        this.#length = length
        this.#isIn = isIn
    }

    /** A price of a bar came. */
    heard(time: number): void {
        const now = Date.now()
        this.#heardAt = now
        if (time !== this.#bar) {
            this.#bar = time
            clearTimeout(this.#atEnd)
            const [least, most] = BEFORE
            const wait =
                time +
                this.#length -
                least -
                Math.random() * (most - least) -
                now
            // Nobody knows the hour at which a day ends.
            if (wait > 0 && this.#length < 86_400_000) {
                this.#atEnd = setTimeout(() => this.#ask(), wait)
            }
        }
        this.#watch()
    }

    /** A signal leaves, which uses the connection too. */
    sent(): void {
        this.#watch()
    }

    /** For good. A signal that was being written down can still leave after it. */
    stop(): void {
        this.#isStopped = true
        clearTimeout(this.#atEnd)
        clearTimeout(this.#often)
    }

    #watch(): void {
        if (
            isNode &&
            !this.#isStopped &&
            this.#often === undefined &&
            this.#isIn() &&
            Date.now() < this.#heardAt + QUIET
        ) {
            this.#often = setTimeout(() => {
                this.#often = undefined
                this.#ask()
                this.#watch()
            }, EVERY)
        }
    }

    #ask(): void {
        const now = Date.now()
        if (now < (asked.get(this.#client) ?? 0) + ENOUGH) {
            return
        }
        asked.set(this.#client, now)
        // Whatever is wrong shows when something is sent.
        this.#client.market
            .getClock({ assetClass: MarketAssetClass.UsEquity })
            .catch(() => {})
    }
}
