import {
    type Account,
    barOf,
    barsOf,
    type ChartBar,
    type Feed,
    type Instrument,
    listedAs,
    Store,
} from '@traderspost/accounts'
import { priceText } from '@traderspost/accounts/text'
import type { TradersPostClient } from '@traderspost/sdk'

const DAY = 86_400_000

/** How far a price is from the close before its day. `at` is when it was traded, or undefined when it is itself the newest close. */
export function changeOf(
    price: number,
    at: number | undefined,
    days: ChartBar[],
): {
    before: number | null
    change: number
    percent: number
    way: string
    /** The newest day is over, and this price is of the next one. */
    isNextDay: boolean
} {
    const today = days.at(-1)
    // Before the market opens the newest day is the one before.
    const isNextDay =
        at !== undefined && today !== undefined && at - today.time >= DAY
    const before = (isNextDay ? today : days.at(-2))?.close ?? null
    const change = before === null ? 0 : price - before

    return {
        before,
        change,
        percent: before ? (change / before) * 100 : 0,
        way: change > 0 ? 'up' : change < 0 ? 'down' : '',
        isNextDay,
    }
}

export function changeText({
    price,
    change,
    percent,
}: {
    price: number
    change: number
    percent: number
}): string {
    const sign = change < 0 ? '−' : '+'

    return `${sign}${priceText(Math.abs(change), price)} (${sign}${Math.abs(percent).toFixed(2)}%)`
}

interface Said {
    status: string | null | undefined
    minMove: string | undefined
    pointValue: string | undefined
}

/** What is known of the charted symbol: its price, the change since the close before, and how its prices go. */
export class Quote extends Store {
    /** The newest day with trades, to know a holiday by. */
    lastDay: string | undefined
    /** The broker sends the prices late, as one does without the exchange's realtime data. */
    isDelayed = false
    /** The step of its prices, when the broker or TradersPost says. */
    minMove: string | undefined
    /** What a move of 1 is worth for one unit, when the broker or TradersPost says. */
    pointValue: string | undefined
    /** Whether its price is still on its way. */
    isLoading = true
    #client: TradersPostClient
    #asked = 0
    #closes: ChartBar[] | null = null
    #last: { price: number; at: number } | null = null
    /** What the broker said of each symbol, which stays the same. */
    #said = new Map<string, Said>()

    constructor(client: TradersPostClient) {
        super()
        this.#client = client
    }

    async load(
        account: Account,
        feed: Feed,
        ticker: Instrument,
    ): Promise<void> {
        const mine = ++this.#asked
        this.#closes = null
        this.#last = null
        this.isLoading = true
        this.lastDay = undefined
        this.isDelayed = false
        this.minMove = undefined
        this.pointValue = undefined
        this.changed()
        this.#ask(account, feed, ticker, mine)
        try {
            const { data } = await barsOf(this.#client, feed, {
                symbol: ticker.symbol,
                assetClass: ticker.assetClass,
                timeframe: '1d',
                session: 'regular',
                limit: 2,
            })
            if (mine === this.#asked && data.length > 0) {
                this.#closes = data.map(barOf)
                this.lastDay = data.at(-1)?.time.toISOString().slice(0, 10)
            }
        } catch {
            // The chart says what is wrong.
        }
        if (mine === this.#asked) {
            this.isLoading = false
            this.changed()
        }
    }

    /** The bars do not say that they are late, the broker's quote does. */
    async #ask(
        { id }: Account,
        feed: Feed,
        { symbol, assetClass }: Instrument,
        mine: number,
    ): Promise<void> {
        if (id === undefined || assetClass === 'index') {
            return
        }
        const key = [id, assetClass, symbol].join()
        const said =
            this.#said.get(key) ??
            (await this.#read(id, key, { symbol, assetClass }))
        if (mine === this.#asked) {
            this.isDelayed =
                feed.account !== undefined && said.status === 'delayed'
            this.minMove = said.minMove
            this.pointValue = said.pointValue
            this.changed()
        }
    }

    async #read(
        id: string,
        key: string,
        ticker: Pick<Instrument, 'symbol' | 'assetClass'>,
    ): Promise<Said> {
        const quote = await this.#client.quotes
            .get({ id, ...ticker })
            .catch((error: unknown) => {
                // Some brokers have none.
                console.warn(error)

                return null
            })
        const isWhole = quote?.minMove != null && quote.pointValue != null
        const listed = isWhole
            ? null
            : await listedAs(this.#client, ticker).catch((error: unknown) => {
                  console.error(error)

                  return null
              })
        const said = {
            status: quote?.status,
            minMove: quote?.minMove ?? listed?.minMove ?? undefined,
            pointValue: quote?.pointValue ?? listed?.pointValue ?? undefined,
        }
        if (quote !== null) {
            this.#said.set(key, said)
        }

        return said
    }

    traded(bar: ChartBar): void {
        this.#last = { price: bar.close, at: Date.now() }
        this.changed()
    }

    /** The price now, or null. */
    get price(): number | null {
        return this.#last?.price ?? this.#closes?.at(-1)?.close ?? null
    }

    /** As the page shows it, or null while there is no close to compare the price with. */
    get text(): { price: string; change: string; way: string } | null {
        const today = this.#closes?.at(-1)
        if (today === undefined) {
            return null
        }
        const price = this.#last?.price ?? today.close
        const { before, change, percent, way } = changeOf(
            price,
            this.#last?.at,
            this.#closes ?? [],
        )
        if (before === null) {
            return { price: priceText(price), change: '', way: '' }
        }

        return {
            price: priceText(price),
            change: changeText({ price, change, percent }),
            way,
        }
    }
}
