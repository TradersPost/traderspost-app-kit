import type { Quote, TradersPostClient } from '@traderspost/sdk'
import {
    type Account,
    type Instrument,
    isSameInstrument,
    OWN_CLASSES,
} from './accounts.ts'
import { barOf, barsOf, type ChartBar } from './bars.ts'
import { changeOf } from './change.ts'
import { marketNow } from './market-hours.ts'
import { priceIn, type Quoting } from './quotes.ts'
import { Store } from './store.ts'
import { onStored, readStored, writeStored } from './stored.ts'

type Named = Pick<Instrument, 'symbol' | 'assetClass'>

const DAY = 86_400_000
/** How many symbols are asked for their days at once. */
const AT_ONCE = 4
/** Those have no bars. */
const WITHOUT_DAYS = ['option', 'index_options']
const keyOf = ({ symbol, assetClass }: Named) => `${assetClass} ${symbol}`

const isInstrument = (one: unknown): one is Instrument =>
    typeof one === 'object' &&
    one !== null &&
    'symbol' in one &&
    typeof one.symbol === 'string' &&
    'assetClass' in one &&
    typeof one.assetClass === 'string'

/** The symbols somebody keeps an eye on, with the price of each as it moves and its change today. They are kept in this browser, or where `setStorage` says. */
export class Watchlist extends Store {
    symbols: Instrument[]
    #client: TradersPostClient
    #quotes: Quoting
    #key: string
    #account: Account | null = null
    #last = new Map<string, Quote>()
    /** The last two days of each symbol: undefined until they are asked for, and null while they are on their way. */
    #days = new Map<string, ChartBar[] | null>()
    /** The day they were read on. The next one begins after the markets here close. */
    #readOn = 0
    #followed = ''
    #stop = () => {}
    #stopStored: () => void

    /** `quotes` is the stream, or a `SharedQuotes`. `start` is what is in it the first time. `key` keeps two lists apart. */
    constructor(
        client: TradersPostClient,
        quotes: Quoting,
        {
            start = [],
            key = 'traderspost-watchlist',
        }: { start?: Instrument[]; key?: string } = {},
    ) {
        super()
        this.#client = client
        this.#quotes = quotes
        this.#key = key
        this.symbols = this.#kept() ?? start
        this.#stopStored = onStored(key, () => {
            this.symbols = this.#kept() ?? start
            this.#update()
        })
    }

    #kept(): Instrument[] | null {
        const kept = readStored(this.#key)

        return Array.isArray(kept) ? kept.filter(isInstrument) : null
    }

    /** Whose market data the prices are: that of the account's broker, or of TradersPost when it streams none. */
    follow(account: Account): void {
        this.#account = account
        this.#update()
    }

    /** Stops the prices, for good. */
    close(): void {
        this.#stop()
        this.#stopStored()
    }

    has(instrument: Named): boolean {
        return this.symbols.some(one => isSameInstrument(one, instrument))
    }

    add(instrument: Instrument): void {
        if (!this.has(instrument)) {
            this.#set([...this.symbols, instrument])
        }
    }

    remove(instrument: Named): void {
        this.#set(
            this.symbols.filter(one => !isSameInstrument(one, instrument)),
        )
    }

    /** The last trade, or the newest close while there is none. Null when neither is known. */
    priceOf(instrument: Named): number | null {
        const last = this.#last.get(instrument.symbol)

        return (
            (last && priceIn(last)) ??
            this.#days.get(keyOf(instrument))?.at(-1)?.close ??
            null
        )
    }

    /** How far the price is from the close before its day, or null when that is not known. */
    changeOf(instrument: Named): ReturnType<typeof changeOf> | null {
        const price = this.priceOf(instrument)
        const days = this.#days.get(keyOf(instrument))
        if (price === null || !days) {
            return null
        }
        const last = this.#last.get(instrument.symbol)
        const newest = days.at(-1)
        const market = marketNow(
            instrument.assetClass,
            newest && new Date(newest.time).toISOString().slice(0, 10),
        )
        // A quote of the night is still about the day before.
        const isLive = last && priceIn(last) !== null && market !== 'closed'
        const at = isLive ? (last.quotedAt?.getTime() ?? Date.now()) : undefined
        const change = changeOf(price, at, days)

        return change.before === null ? null : change
    }

    /** Whether its price is some minutes late. */
    isDelayed({ symbol }: Named): boolean {
        return this.#last.get(symbol)?.status === 'delayed'
    }

    /** Whether its days are still on their way. */
    isLoading(instrument: Named): boolean {
        return this.#days.get(keyOf(instrument)) === null
    }

    #set(symbols: Instrument[]): void {
        this.symbols = symbols
        writeStored(this.#key, symbols)
        this.#update()
    }

    #update(): void {
        const account = this.#account
        if (account !== null) {
            const symbols = [
                ...new Set(this.symbols.map(({ symbol }) => symbol)),
            ].sort()
            const followed = [account.key, ...symbols].join()
            if (followed !== this.#followed) {
                this.#followed = followed
                // The new ones first, so that shared prices go on.
                const stop = this.#stop
                this.#stop = this.#quotes.quotes(account.id, symbols, quote => {
                    this.#last.set(quote.symbol, quote)
                    if (Math.floor(Date.now() / DAY) !== this.#readOn) {
                        this.#readDays(account)
                    }
                    this.changed()
                })
                stop()
            }
            this.#readDays(account)
        }
        this.changed()
    }

    /** The days of a symbol are read once a day: its last close is the same at every broker. */
    async #readDays(account: Account): Promise<void> {
        const today = Math.floor(Date.now() / DAY)
        const isNewDay = today !== this.#readOn
        this.#readOn = today
        const wanted = this.symbols.filter(
            one =>
                (isNewDay || !this.#days.has(keyOf(one))) &&
                !WITHOUT_DAYS.includes(one.assetClass),
        )
        for (const one of wanted) {
            // What was read yesterday is shown until the new ones come.
            this.#days.set(keyOf(one), this.#days.get(keyOf(one)) ?? null)
        }
        const readNext = async (): Promise<void> => {
            for (let one = wanted.shift(); one; one = wanted.shift()) {
                this.#days.set(keyOf(one), await this.#daysOf(account, one))
                this.changed()
            }
        }
        await Promise.all(Array.from({ length: AT_ONCE }, readNext))
    }

    async #daysOf(
        { feeds: [first, ...others] }: Account,
        { symbol, assetClass }: Instrument,
    ): Promise<ChartBar[]> {
        const feeds = OWN_CLASSES.includes(assetClass)
            ? [first, ...others]
            : [first]
        for (const feed of feeds) {
            try {
                const { data } = await barsOf(this.#client, feed, {
                    symbol,
                    assetClass,
                    timeframe: '1d',
                    session: 'regular',
                    limit: 2,
                })

                return data.map(barOf)
            } catch (error) {
                console.warn(error)
            }
        }

        return []
    }
}
