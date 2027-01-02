import {
    type Account,
    type Instrument,
    Store,
    type Timeframe,
} from '@traderspost/accounts'
import { type ResultSource, Results } from '@traderspost/analytics'
import {
    type Bar,
    backtestInPieces,
    backtestTogetherInPieces,
    clockIn,
    type InputValue,
    insideOf,
    type Measures,
    type Member,
    measuresOf,
    type Result,
    SETTINGS,
    type Settings,
    type Strategy,
    valuesOf,
    type Workers,
} from '@traderspost/engine'
import type {
    AssetClass,
    BarSessionChoice,
    TradersPostClient,
} from '@traderspost/sdk'
import { TestedAnalytics } from './analytics.ts'
import { AssetReader } from './asset.ts'
import { BarReader, finerOf, isOfDays, LENGTHS } from './bars.ts'
import { NoBarsError, TooManyBarsError } from './shelf.ts'
import type { BarStore } from './store.ts'

/** What is tried, and on what. */
export interface Plan {
    strategy: Strategy
    ticker: Instrument
    /** For the bars that only a broker has, as those of futures. */
    account: Account | null
    /** More symbols of the same kind that the strategy trades at the same time, with the money of the same account. */
    others?: Instrument[]
    /** Whether smaller bars are read too, which tell how the price moved inside of one. It takes longer. */
    isFine?: boolean
    timeframe: Timeframe
    /** Whether a stock has its bars before and after the market too. */
    session: BarSessionChoice
    /** The first day and the last one, both in it, as `2026-01-31`. */
    from: string
    to: string
    /** Those that are not the default of the strategy. */
    inputs: Record<string, InputValue>
    /** Those that are not of the strategy. */
    settings: Partial<Settings>
}

const DAY = 86_400_000
/** A run that takes less, in milliseconds, is not given up for the next one. */
const SOON = 300
/** How many smaller bars tell how the price moved, at most. */
const MOST_FINE = 100_000
/** What a future needs in the account for its value. Brokers ask for more or less, and change it. */
const FUTURES_MARGIN = 0.1

/** The settings a run has: what was chosen, then those of the strategy, then the usual ones for what is traded. */
export function settingsOf({
    strategy,
    ticker,
    settings,
}: Pick<Plan, 'strategy' | 'ticker' | 'settings'>): Settings {
    const isFuture = ticker.assetClass === 'futures'
    const own = strategy.settings ?? {}
    const usual: Settings = {
        ...SETTINGS,
        timezone: 'America/New_York',
        ...(isFuture && { margin: FUTURES_MARGIN }),
        ...own,
    }

    return {
        ...usual,
        // A part of the account is rarely a whole contract.
        ...(isFuture && !('quantity' in usual.size)
            ? { size: { quantity: 1 } }
            : {}),
        ...settings,
    }
}

/** When a day starts on the clocks of a time zone. */
function startOf(day: string, timezone: string): number {
    const midnight = Date.parse(day)
    const there = clockIn(timezone)(midnight)
    const shown =
        Date.parse(there.day) + (there.hour * 60 + there.minute) * 60_000

    return midnight - (shown - midnight)
}

/**
 * Tries a strategy on bars of the past, again whenever something is changed. The bars are read once and kept. What came out is in `result`, and in
 * `results` as TradersPost Analytics would have it, for every component that shows real trades.
 */
export class Backtest extends Store {
    plan: Plan
    state: 'reading' | 'running' | 'ready' | 'failed' = 'reading'
    /** Of the state, from 0 to 1. */
    progress = 0
    /** The last one that worked, or null. While another one runs it is of the plan before. */
    result: Result | null = null
    error: unknown = null
    /** What the result was made from, for more runs of the same. The one of the plan is the first. */
    members: Member[] = []
    readonly results: Results
    readonly workers: Workers | undefined
    #reader: BarReader
    #assets: AssetReader
    #tested: TestedAnalytics | null = null
    #first = Promise.withResolvers<TestedAnalytics>()
    #run = new AbortController()
    /** How long the last run took, in milliseconds. */
    #took = Infinity
    /** Whether the plan was changed since the run that is on its way began. */
    #isNext = false
    #range: string
    #measures: { of: Result; are: Measures } | null = null

    constructor(
        client: TradersPostClient,
        plan: Plan,
        {
            workers,
            store = null,
        }: {
            /** For a `Study` of the test, which then runs on several cores. */
            workers?: Workers
            /** Where bars stay for the next time. See `PageBars`. */
            store?: BarStore | null
        } = {},
    ) {
        super()
        this.workers = workers
        this.#reader = new BarReader(client, { store })
        this.#assets = new AssetReader(client)
        this.plan = plan
        const { from, to } = plan
        this.#range = `${from} ${to}`
        this.results = new Results(
            { analytics: this.#answers() },
            { range: { from, to } },
        )
        this.run()
    }

    /** Whose days and hours the results are in. Bars of a day have no hour, and belong to the day they are written with. */
    get timezone(): string {
        return isOfDays(this.plan.timeframe) ? 'UTC' : 'America/New_York'
    }

    /** All settings of the next run. */
    get settings(): Settings {
        return settingsOf(this.plan)
    }

    /** All inputs of the next run. */
    get inputs(): Record<string, InputValue> {
        return valuesOf(this.plan.strategy.inputs, this.plan.inputs)
    }

    /** Everything there is to say about the result, or null before there is one. */
    get measures(): Measures | null {
        const { result } = this
        if (result === null) {
            return null
        }
        if (this.#measures?.of !== result) {
            this.#measures = { of: result, are: measuresOf(result) }
        }

        return this.#measures.are
    }

    /** Changes the plan and runs it. Another strategy starts with inputs and settings of its own. */
    change(change: Partial<Plan>): void {
        this.plan = {
            ...this.plan,
            ...(change.strategy !== undefined && { inputs: {}, settings: {} }),
            // One contract is not one share.
            ...(change.ticker !== undefined &&
                change.ticker.assetClass !== this.plan.ticker.assetClass && {
                    settings: {},
                    others: [],
                }),
            ...change,
        }
        const isSmall = Object.keys(change).every(
            name => name === 'inputs' || name === 'settings',
        )
        if (isSmall && this.state === 'running' && this.#took < SOON) {
            // While somebody drags an input, each of these shows before the next one. Otherwise none would be done before the last.
            this.#isNext = true
            this.changed()
        } else {
            this.run()
        }
    }

    setInput(name: string, value: InputValue): void {
        this.change({ inputs: { ...this.plan.inputs, [name]: value } })
    }

    setSettings(settings: Partial<Settings>): void {
        this.change({ settings: { ...this.plan.settings, ...settings } })
    }

    /** Runs the plan. One that still runs is given up. */
    async run(): Promise<void> {
        this.#run.abort()
        this.#isNext = false
        const run = new AbortController()
        this.#run = run
        const { signal } = run
        const { plan, timezone, settings } = this
        const { strategy, ticker, others = [], inputs } = plan
        const from = startOf(plan.from, timezone)
        this.#set({ state: 'reading', progress: 0, error: null })
        try {
            const tickers = [
                ticker,
                ...others.filter(({ symbol }) => symbol !== ticker.symbol),
            ]
            const parts = tickers.map(() => 0)
            const members = await Promise.all(
                tickers.map((one, index) =>
                    this.#read(plan, one, from, signal, part => {
                        parts[index] = part
                        this.#set({
                            progress:
                                parts.reduce((sum, each) => sum + each, 0) /
                                parts.length,
                        })
                    }),
                ),
            )
            signal.throwIfAborted()
            this.#set({ state: 'running', progress: 0 })
            const since = performance.now()
            const options = {
                settings,
                from,
                signal,
                onProgress: (progress: number) => this.#set({ progress }),
            }
            const [first] = members
            const result =
                members.length > 1 || first === undefined
                    ? (
                          await backtestTogetherInPieces(
                              strategy,
                              members.map(one => ({ ...one, inputs })),
                              options,
                          )
                      ).result
                    : await backtestInPieces(strategy, first.bars, {
                          ...options,
                          instrument: first.instrument,
                          inputs,
                          ...(first.inside && { inside: first.inside }),
                      })
            signal.throwIfAborted()
            this.#took = performance.now() - since
            this.result = result
            this.members = members
            this.#tested = new TestedAnalytics(result, {
                // What has bars is one of these.
                assetClass: ticker.assetClass as AssetClass,
                timezone,
            })
            this.#first.resolve(this.#tested)
            this.#show(plan)
            if (this.#isNext) {
                return await this.run()
            }
            this.#set({ state: 'ready', progress: 1 })
        } catch (error) {
            if (!signal.aborted) {
                // What was wrong can be right in the next one.
                if (this.#isNext) {
                    return await this.run()
                }
                this.#set({ state: 'failed', error })
            }
        }
    }

    /** When the first day of the plan starts. */
    get from(): number {
        return startOf(this.plan.from, this.timezone)
    }

    /** The bars of one symbol, and what it is. */
    async #read(
        plan: Plan,
        ticker: Instrument,
        from: number,
        signal: AbortSignal,
        onProgress: (part: number) => void,
    ): Promise<Member> {
        const { timeframe, session, account } = plan
        const wanted = {
            ticker,
            timeframe,
            session,
            from,
            to: startOf(nextDay(plan.to), this.timezone),
        }
        const finer = plan.isFine === true ? finerOf(wanted) : null
        const half = finer === null ? 1 : 0.5
        const [instrument, bars] = await Promise.all([
            this.#assets.read(ticker),
            this.#reader.read(wanted, {
                account,
                signal,
                onProgress: part => onProgress(part * half),
            }),
        ])
        if (finer === null) {
            return { instrument, bars }
        }
        const small = await this.#readFine(
            { ...wanted, timeframe: finer },
            {
                account,
                signal,
                onProgress: part => onProgress(half + part * half),
            },
        )

        return { instrument, bars, inside: insideOf(bars, small) }
    }

    /** The newest of them, as many as can be read. Before that, how the price moved is guessed. */
    async #readFine(
        wanted: Parameters<BarReader['read']>[0],
        options: Parameters<BarReader['read']>[1],
    ): Promise<Bar[]> {
        const now = Date.now()
        const from = Math.max(
            wanted.from,
            now - MOST_FINE * LENGTHS[wanted.timeframe],
        )
        if (from >= wanted.to) {
            return []
        }
        try {
            return await this.#reader.read({ ...wanted, from }, options)
        } catch (error) {
            if (
                error instanceof TooManyBarsError ||
                error instanceof NoBarsError
            ) {
                return []
            }
            throw error
        }
    }

    /** Stops what still runs. */
    close(): void {
        this.#run.abort()
        this.results.close()
    }

    #set(
        change: Partial<Pick<Backtest, 'state' | 'progress' | 'error'>>,
    ): void {
        Object.assign(this, change)
        this.changed()
    }

    #show({ from, to }: Plan): void {
        const range = `${from} ${to}`
        if (range === this.#range) {
            this.results.refresh()

            return
        }
        this.#range = range
        this.results.setMonth(to.slice(0, 7))
        this.results.choose({ range: { from, to } })
    }

    /** What is asked before the first result waits for it. */
    #answers(): ResultSource['analytics'] {
        const now = async () => this.#tested ?? this.#first.promise

        return {
            getSummary: async asked => (await now()).getSummary(asked),
            getCumulativePnl: async asked =>
                (await now()).getCumulativePnl(asked),
            getCalendar: async asked => (await now()).getCalendar(asked),
            getBreakdown: async asked => (await now()).getBreakdown(asked),
            listTrades: async asked => (await now()).listTrades(asked),
            getTrade: async asked => (await now()).getTrade(asked),
        }
    }
}

const nextDay = (day: string): string =>
    new Date(Date.parse(day) + DAY).toISOString().slice(0, 10)
