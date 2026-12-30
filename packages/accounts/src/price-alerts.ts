import type { Quote } from '@traderspost/sdk'
import { type Account, type Instrument, isSameInstrument } from './accounts.ts'
import { priceIn, type Quoting } from './quotes.ts'
import { Store } from './store.ts'
import { onStored, readStored, writeStored } from './stored.ts'

type Named = Pick<Instrument, 'symbol' | 'assetClass'>

/** Waits for a trade at a price, or beyond it. */
export interface PriceAlert extends Named {
    id: string
    price: number
    /** Whether the price has to rise to it, or to fall. */
    way: 'up' | 'down'
}

export interface Reached {
    alert: PriceAlert
    /** The trade that did it. */
    price: number
    /** The prices are some minutes late, and so is this. */
    isDelayed: boolean
}

const isAlert = (one: unknown): one is PriceAlert =>
    typeof one === 'object' &&
    one !== null &&
    'id' in one &&
    'symbol' in one &&
    typeof one.symbol === 'string' &&
    'assetClass' in one &&
    'price' in one &&
    typeof one.price === 'number' &&
    'way' in one &&
    (one.way === 'up' || one.way === 'down')

/**
 * Tells once when a price is reached. It looks at the live prices in the browser, so it only works while the app is open. An alert is kept until
 * then, and one whose price was passed meanwhile tells at the next price. Nothing is sent to a broker: a stop order is no alert.
 */
export class PriceAlerts extends Store {
    all: PriceAlert[]
    #quotes: Quoting
    #key: string
    #onReached: (reached: Reached) => void
    #account: Account | null = null
    #last = new Map<string, Quote>()
    #followed = ''
    #stop = () => {}
    #stopStored: () => void

    /** `quotes` is the stream, or a `SharedQuotes`. */
    constructor(
        quotes: Quoting,
        {
            onReached,
            key = 'traderspost-alerts',
        }: { onReached: (reached: Reached) => void; key?: string },
    ) {
        super()
        this.#quotes = quotes
        this.#key = key
        this.#onReached = onReached
        this.all = this.#kept()
        this.#stopStored = onStored(key, () => {
            this.all = this.#kept()
            this.#update()
        })
    }

    #kept(): PriceAlert[] {
        const kept = readStored(this.#key)

        return Array.isArray(kept) ? kept.filter(isAlert) : []
    }

    /** Whose market data it goes by: that of the account's broker, or of TradersPost when it streams none. */
    follow(account: Account): void {
        this.#account = account
        this.#update()
    }

    /** Stops looking, for good. The alerts stay for the next time. */
    close(): void {
        this.#stop()
        this.#stopStored()
    }

    /** Its last trade, or null while none came: an alert waits for the first one. */
    priceOf({ symbol }: Named): number | null {
        const last = this.#last.get(symbol)

        return last === undefined ? null : priceIn(last)
    }

    of(instrument: Named): PriceAlert[] {
        return this.all.filter(one => isSameInstrument(one, instrument))
    }

    /** Tells when `price` is reached from `now`, the price at the moment. Null when it is there already. */
    add(
        { symbol, assetClass }: Named,
        price: number,
        now: number,
    ): PriceAlert | null {
        if (!(price > 0) || price === now) {
            return null
        }
        const way = price > now ? 'up' : 'down'
        const same = this.all.find(
            one =>
                isSameInstrument(one, { symbol, assetClass }) &&
                one.price === price &&
                one.way === way,
        )
        if (same !== undefined) {
            return same
        }
        const alert: PriceAlert = {
            id: crypto.randomUUID(),
            symbol,
            assetClass,
            price,
            way,
        }
        this.#set([...this.all, alert])

        return alert
    }

    remove(id: string): void {
        this.#set(this.all.filter(one => one.id !== id))
    }

    #set(all: PriceAlert[]): void {
        this.all = all
        writeStored(this.#key, all)
        this.#update()
    }

    #update(): void {
        const account = this.#account
        if (account !== null) {
            const symbols = [
                ...new Set(this.all.map(({ symbol }) => symbol)),
            ].sort()
            const followed = [account.key, ...symbols].join()
            if (followed !== this.#followed) {
                this.#followed = followed
                this.#last.clear()
                const stop = this.#stop
                this.#stop = this.#quotes.quotes(account.id, symbols, quote => {
                    const isFirst = !this.#last.has(quote.symbol)
                    this.#last.set(quote.symbol, quote)
                    this.#look(quote)
                    if (isFirst) {
                        this.changed()
                    }
                })
                stop()
            } else {
                // One that was added can be reached by the price that is here.
                for (const quote of [...this.#last.values()]) {
                    this.#look(quote)
                }
            }
        }
        this.changed()
    }

    #look(quote: Quote): void {
        const price = priceIn(quote)
        if (price === null) {
            return
        }
        const isReached = (one: PriceAlert) =>
            one.symbol === quote.symbol &&
            (one.way === 'up' ? price >= one.price : price <= one.price)
        if (!this.all.some(isReached)) {
            return
        }
        const reached = this.all.filter(isReached)
        // Another tab may have told of it a moment ago. Null is a browser that keeps nothing.
        const kept =
            readStored(this.#key) === null
                ? null
                : new Set(this.#kept().map(({ id }) => id))
        this.#set(this.all.filter(one => !isReached(one)))
        for (const alert of reached) {
            if (kept === null || kept.has(alert.id)) {
                this.#onReached({
                    alert,
                    price,
                    isDelayed: quote.status === 'delayed',
                })
            }
        }
    }
}
