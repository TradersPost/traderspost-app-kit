// The option chain of a stock or an index: its expirations, the strikes of one of them, and their prices as they move.

import type {
    OptionExpiration,
    OptionStrike,
    OptionType,
    Quote,
    TradersPostClient,
} from '@traderspost/sdk'
import { type Account, type Instrument, idOf } from './accounts.ts'
import type { Quoting } from './quotes.ts'
import { Store } from './store.ts'

/** Strikes nearest the price. A stream may follow 100 symbols, and each strike has a call and a put. */
const FEW = 12
const MANY = 36

/** The contracts at one strike. */
export interface StrikeRow {
    strike: number
    /** What its contracts start with, when the chain has several of those. Null otherwise. */
    root: string | null
    call: OptionStrike
    put: OptionStrike | undefined
}

/** The puts beside the calls of the same strike and root. */
export function strikeRows(
    calls: OptionStrike[],
    puts: OptionStrike[],
): StrikeRow[] {
    const hasRoots = new Set(calls.map(({ root }) => root)).size > 1
    const keyOf = ({ root, price }: OptionStrike) => `${root} ${price}`
    const putOf = new Map(puts.map(put => [keyOf(put), put]))

    return calls.map(call => ({
        strike: Number(call.price),
        root: hasRoots ? call.root : null,
        call,
        put: putOf.get(keyOf(call)),
    }))
}

/** The prices of the contracts. They move all the time, so what shows them can wait a moment and the rest of the chain does not. */
export class ContractPrices extends Store {
    #of = new Map<string, Pick<Quote, 'bid' | 'ask'>>()

    /** The price of a contract, or null while it is not known. */
    of({ symbol }: OptionStrike, kind: 'bid' | 'ask'): string | null {
        return this.#of.get(symbol ?? '')?.[kind] ?? null
    }

    quoted(quotes: Quote[]): void {
        for (const { symbol, bid, ask } of quotes) {
            const before = this.#of.get(symbol)
            this.#of.set(symbol, {
                bid: bid ?? before?.bid ?? null,
                ask: ask ?? before?.ask ?? null,
            })
        }
        this.changed()
    }

    clear(): void {
        this.#of.clear()
        this.changed()
    }
}

export class OptionChain extends Store {
    account: Account
    ticker: Instrument
    dates: OptionExpiration[] = []
    /** The expiration that is shown. */
    date = ''
    rows: StrikeRow[] = []
    /** `busy` has the rows of another date on their way: nothing of those that are there can be picked. `none` is a symbol without options. */
    state: 'loading' | 'ready' | 'busy' | 'none' | 'failed' = 'loading'
    error: unknown = null
    hasMore = false
    readonly prices = new ContractPrices()
    #client: TradersPostClient
    #quotes: Quoting
    #asked = 0
    #stop = () => {}

    /** `quotes` is where its prices come from: the stream. */
    constructor(
        client: TradersPostClient,
        quotes: Quoting,
        account: Account,
        ticker: Instrument,
    ) {
        super()
        this.#client = client
        this.#quotes = quotes
        this.account = account
        this.ticker = ticker
    }

    /** Whether the dates or the strikes are on their way. */
    get isLoading(): boolean {
        return this.state === 'loading' || this.state === 'busy'
    }

    /** Reads the chain, and gives how to stop its prices. */
    open(): () => void {
        this.#read()

        return () => {
            this.#asked++
            this.#stop()
        }
    }

    choose(date: string): void {
        this.date = date
        this.#load(FEW)
    }

    showMore(): void {
        this.#load(MANY)
    }

    async #read(): Promise<void> {
        const mine = ++this.#asked
        try {
            const { data } = await this.#client.options.listExpirations({
                id: idOf(this.account),
                symbol: this.ticker.symbol,
            })
            if (mine !== this.#asked) {
                return
            }
            const [first] = data
            if (first === undefined) {
                this.#end('none')

                return
            }
            this.dates = data
            this.choose(first.expirationDate)
        } catch (error) {
            if (mine === this.#asked) {
                this.#end('failed', error)
            }
        }
    }

    #end(state: 'none' | 'failed', error: unknown = null): void {
        this.#stop()
        this.rows = []
        this.hasMore = false
        this.state = state
        this.error = error
        this.changed()
    }

    #strikes(optionType: OptionType, strikeCount: number) {
        return this.#client.options.listStrikes({
            id: idOf(this.account),
            symbol: this.ticker.symbol,
            expirationDate: this.date,
            optionType,
            strikeCount,
        })
    }

    async #load(count: number): Promise<void> {
        const mine = ++this.#asked
        // What is there stays until the next is.
        this.state = this.rows.length === 0 ? 'loading' : 'busy'
        this.hasMore = false
        this.changed()
        try {
            const [calls, puts] = await Promise.all([
                this.#strikes('call', count),
                this.#strikes('put', count),
            ])
            if (mine !== this.#asked) {
                return
            }
            this.#stop()
            this.prices.clear()
            this.rows = strikeRows(calls.data, puts.data)
            this.state = 'ready'
            this.hasMore = count !== MANY && calls.truncated
            this.changed()
            const symbols = this.rows
                .flatMap(({ call, put }) => [call.symbol, put?.symbol])
                .filter(symbol => symbol != null)
            this.#stop = this.#quotes.quotes(this.account.id, symbols, quote =>
                this.prices.quoted([quote]),
            )
        } catch (error) {
            if (mine === this.#asked) {
                this.#end('failed', error)
            }
        }
    }
}
