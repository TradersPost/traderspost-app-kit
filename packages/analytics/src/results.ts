// The results of the Analytics page of TradersPost. TradersPost works them out from the fills at the brokers; nothing is added up here.
import { type Account, idOf, Store } from '@traderspost/accounts'
import {
    type AnalyticsAssetClass,
    type AnalyticsBreakdown,
    type AnalyticsBreakdownGroup,
    type AnalyticsCalendar,
    type AnalyticsCumulativePnl,
    AnalyticsGroupBy,
    type AnalyticsSummary,
    type AnalyticsTrade,
    ApiError,
    DateRange,
    type OrderSide,
    type TradersPostClient,
} from '@traderspost/sdk'
import { shiftMonth } from './month.ts'

/** A range by its name, or from one day to another, both as `2026-01-31` and both in it. */
export type Range = DateRange | { from: string; to: string }

/** Whose trades, and which. Null is all of them. */
export interface Filters {
    range: Range
    account: Account | null
    /** The trades a strategy opened or closed. */
    strategy: { id: string; name: string } | null
    assetClass: AnalyticsAssetClass | null
    /** As the trades have it, up to the contract: `NQH2027`, not `NQ`. */
    symbol: string | null
    side: OrderSide | null
}

export const NO_FILTERS: Filters = {
    range: DateRange.Last30Days,
    account: null,
    strategy: null,
    assetClass: null,
    symbol: null,
    side: null,
}

/** One of the answers. While it is read again `now` is still the old one, so that nothing on the page jumps. */
export interface Part<Answer> {
    state: 'loading' | 'ready' | 'failed'
    now: Answer | null
    error: unknown
}

export type Group = AnalyticsBreakdownGroup

type Resource = TradersPostClient['analytics']
type Answers<Name extends keyof Resource> = Resource[Name] extends (
    asked: infer Asked,
    ...options: infer Options
) => PromiseLike<infer Answer>
    ? (asked: Asked, ...options: Options) => PromiseLike<Answer>
    : never

/** Where the results come from: a client of the SDK, or something that answers the same, as a test of a strategy in `@traderspost/runner`. */
export interface ResultSource {
    analytics: {
        [Name in
            | 'getSummary'
            | 'getCumulativePnl'
            | 'getCalendar'
            | 'getBreakdown'
            | 'listTrades'
            | 'getTrade']: Answers<Name>
    }
}

const PAGE = 50
const emptyPart = <Answer>(): Part<Answer> => ({
    state: 'loading',
    now: null,
    error: null,
})

/** The month of a day, as `2026-01`. */
const monthOfDay = (day: string) => day.slice(0, 7)
const today = () => {
    const now = new Date()

    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}
const lastDayOf = (month: string) => {
    const [year = 0, number = 0] = month.split('-').map(Number)

    return `${month}-${new Date(Date.UTC(year, number, 0)).getUTCDate()}`
}

/**
 * How somebody traded: the metrics, the line of the profit, what each symbol or strategy made, a month of days, and the trades. All of it is of the
 * same filters, but for the calendar, which has whole months whatever the range is.
 */
export class Results extends Store {
    filters: Filters
    /** False when the account does not have Analytics. */
    isAvailable = true
    summary: Part<AnalyticsSummary> = emptyPart()
    curve: Part<AnalyticsCumulativePnl> = emptyPart()
    breakdown: Part<AnalyticsBreakdown> = emptyPart()
    calendar: Part<AnalyticsCalendar> = emptyPart()
    trades: Part<AnalyticsTrade[]> = emptyPart()
    /** What `breakdown` is by. */
    groupBy: AnalyticsGroupBy = AnalyticsGroupBy.Symbol
    /** The month of `calendar`, as `2026-01`. */
    month = monthOfDay(today())
    /** The day whose trades are in `trades`, or null for those of the whole range. */
    day: string | null = null
    /** Whether there are more trades than `trades` has. */
    hasMore = false
    #client: ResultSource
    #cursor: string | null = null
    /** Whether somebody chose the month. Until then it is the newest one with trades. */
    #isMonthChosen = false
    /** Whether what is read now says so. */
    #isQuiet = false
    /** What stops the last read of each part. */
    #reads = new Map<string, AbortController>()

    constructor(client: ResultSource, filters: Partial<Filters> = {}) {
        super()
        this.#client = client
        this.filters = { ...NO_FILTERS, ...filters }
        this.reload()
    }

    /** Shows other trades. What is left out stays as it is. */
    choose(filters: Partial<Filters>): void {
        this.filters = { ...this.filters, ...filters }
        this.day = null
        this.reload()
    }

    /** Reads everything again after new trades. What is there stays until the new numbers come, and also when they do not. */
    refresh(): void {
        this.#isQuiet = true
        this.reload()
        this.#isQuiet = false
    }

    /** Reads everything again. */
    reload(): void {
        this.#readSummary()
        this.#readCurve()
        this.#readBreakdown()
        this.#readCalendar()
        this.#readTrades()
    }

    setGroupBy(groupBy: AnalyticsGroupBy): void {
        this.groupBy = groupBy
        // Those of another kind say nothing about these.
        this.breakdown = emptyPart()
        this.#readBreakdown()
    }

    /** Shows only the trades of a group. False for one that has no filter, as the trades no strategy opened. */
    chooseGroup({ key, name }: Group, accounts: Account[] = []): boolean {
        if (key === null) {
            return false
        }
        switch (this.groupBy) {
            case AnalyticsGroupBy.Symbol:
                this.choose({ symbol: key })
                break
            case AnalyticsGroupBy.Strategy:
                this.choose({ strategy: { id: key, name: name ?? key } })
                break
            case AnalyticsGroupBy.AssetClass:
                this.choose({ assetClass: key as AnalyticsAssetClass })
                break
            default: {
                const account = accounts.find(({ id }) => id === key)
                if (account === undefined) {
                    return false
                }
                this.choose({ account })
            }
        }

        return true
    }

    setMonth(month: string): void {
        this.#isMonthChosen = true
        this.month = month
        this.calendar = emptyPart()
        this.#readCalendar()
    }

    /** Shows the trades of one day, or with null those of the whole range again. */
    setDay(day: string | null): void {
        this.day = day
        this.#readTrades()
    }

    /** Reads the next trades of the list. */
    async more(): Promise<void> {
        if (this.#cursor === null || this.trades.state === 'loading') {
            return
        }
        await this.#readTrades(this.#cursor)
    }

    /** One trade by its id, as for the page of it. An id is gone after TradersPost worked out the trades again. */
    async trade(id: string): Promise<AnalyticsTrade> {
        return await this.#client.analytics.getTrade({ id })
    }

    /** Stops what is still read. */
    close(): void {
        for (const read of this.#reads.values()) {
            read.abort()
        }
    }

    #readSummary = () =>
        this.#read('summary', signal =>
            this.#client.analytics.getSummary(this.#query(), { signal }),
        )

    #readCurve = () =>
        this.#read('curve', signal =>
            this.#client.analytics.getCumulativePnl(this.#query(), { signal }),
        )

    #readBreakdown = () =>
        this.#read('breakdown', signal =>
            this.#client.analytics.getBreakdown(
                { ...this.#query(), groupBy: this.groupBy },
                { signal },
            ),
        )

    #readCalendar = () =>
        this.#read('calendar', async signal => {
            const ask = (month: string) =>
                this.#client.analytics.getCalendar(
                    this.#query({ from: `${month}-01`, to: lastDayOf(month) }),
                    { signal },
                )
            if (this.#isMonthChosen) {
                return await ask(this.month)
            }
            // On the first days of a month there is often nothing in it yet, and the one before says more.
            const month = monthOfDay(today())
            const before = shiftMonth(month, -1)
            const answer = await ask(month)
            const earlier =
                answer.periods.length === 0 ? await ask(before) : answer
            const isEarlier = answer !== earlier && earlier.periods.length > 0
            if (!signal.aborted) {
                this.month = isEarlier ? before : month
            }

            return isEarlier ? earlier : answer
        })

    #readTrades = (cursor?: string) =>
        this.#read('trades', async signal => {
            const { day } = this
            const { data, pagination } =
                await this.#client.analytics.listTrades(
                    {
                        ...this.#query(
                            day === null ? undefined : { from: day, to: day },
                        ),
                        limit: PAGE,
                        ...(cursor === undefined ? {} : { cursor }),
                    },
                    { signal },
                )
            if (!signal.aborted) {
                this.#cursor = pagination.nextCursor
                this.hasMore = pagination.hasMore
            }

            return cursor === undefined
                ? data
                : [...(this.trades.now ?? []), ...data]
        })

    #query(range: Range = this.filters.range) {
        const { account, strategy, assetClass, symbol, side } = this.filters

        return {
            ...(typeof range === 'string'
                ? { dateRange: range }
                : { startDate: range.from, endDate: range.to }),
            ...(account !== null && {
                connectionAccountId: idOf(account),
                mode: account.mode,
            }),
            ...(strategy !== null && { strategyId: strategy.id }),
            ...(assetClass !== null && { assetClass }),
            ...(symbol !== null && { symbols: symbol }),
            ...(side !== null && { side }),
        }
    }

    async #read<
        Name extends 'summary' | 'curve' | 'breakdown' | 'calendar' | 'trades',
    >(
        name: Name,
        ask: (
            signal: AbortSignal,
        ) => PromiseLike<NonNullable<this[Name]['now']>>,
    ): Promise<void> {
        this.#reads.get(name)?.abort()
        const read = new AbortController()
        this.#reads.set(name, read)
        const { now } = this[name]
        const isQuiet = this.#isQuiet && this[name].state === 'ready'
        if (!isQuiet) {
            this[name] = { state: 'loading', now, error: null } as this[Name]
            this.changed()
        }
        try {
            const answer = await ask(read.signal)
            if (read.signal.aborted) {
                return
            }
            this[name] = {
                state: 'ready',
                now: answer,
                error: null,
            } as this[Name]
        } catch (error) {
            // Something else was asked for since, or what is there is good enough.
            if (read.signal.aborted || isQuiet) {
                return
            }
            if (error instanceof ApiError && error.status === 404) {
                this.isAvailable = false
            }
            // The old answer is of other filters, and would be taken for this one.
            this[name] = { state: 'failed', now: null, error } as this[Name]
        }
        this.changed()
    }
}
