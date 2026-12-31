import {
    type Account,
    type Instrument,
    listedAs,
    Store,
    type Timeframe,
} from '@traderspost/accounts'
import { type ResultSource, Results } from '@traderspost/analytics'
import {
    type Instrument as Asset,
    backtestInPieces,
    clockIn,
    type InputValue,
    type Result,
    SETTINGS,
    type Settings,
    type Strategy,
    valuesOf,
} from '@traderspost/engine'
import type {
    AssetClass,
    BarSessionChoice,
    TradersPostClient,
} from '@traderspost/sdk'
import { TestedAnalytics } from './analytics.ts'
import { BarReader, isOfDays } from './bars.ts'

/** What is tried, and on what. */
export interface Plan {
    strategy: Strategy
    ticker: Instrument
    /** For the bars that only a broker has, as those of futures. */
    account: Account | null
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
/** The step of a quantity, where it is not a whole one. */
const COIN_STEP = 0.000001
/** What a future needs in the account for its value. Brokers ask for more or less, and change it. */
const FUTURES_MARGIN = 0.1

/** The contract does not say what a move of it is worth, and a result without that would be wrong. */
export class UnknownValueError extends Error {}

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
    readonly results: Results
    #client: TradersPostClient
    #reader: BarReader
    #assets = new Map<string, Asset>()
    #tested: TestedAnalytics | null = null
    #first = Promise.withResolvers<TestedAnalytics>()
    #run = new AbortController()
    #range: string

    constructor(client: TradersPostClient, plan: Plan) {
        super()
        this.#client = client
        this.#reader = new BarReader(client)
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

    /** Changes the plan and runs it. Another strategy starts with inputs and settings of its own. */
    change(change: Partial<Plan>): void {
        this.plan = {
            ...this.plan,
            ...(change.strategy !== undefined && { inputs: {}, settings: {} }),
            // One contract is not one share.
            ...(change.ticker !== undefined &&
                change.ticker.assetClass !== this.plan.ticker.assetClass && {
                    settings: {},
                }),
            ...change,
        }
        this.run()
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
        const run = new AbortController()
        this.#run = run
        const { signal } = run
        const { plan, timezone, settings } = this
        const { strategy, ticker, timeframe, session, account, inputs } = plan
        const from = startOf(plan.from, timezone)
        this.#set({ state: 'reading', progress: 0, error: null })
        try {
            const [asset, bars] = await Promise.all([
                this.#assetOf(ticker),
                this.#reader.read(
                    {
                        ticker,
                        timeframe,
                        session,
                        from,
                        to: startOf(nextDay(plan.to), timezone),
                    },
                    {
                        account,
                        signal,
                        onProgress: progress => this.#set({ progress }),
                    },
                ),
            ])
            signal.throwIfAborted()
            this.#set({ state: 'running', progress: 0 })
            const result = await backtestInPieces(strategy, bars, {
                instrument: asset,
                settings,
                inputs,
                from,
                signal,
                onProgress: progress => this.#set({ progress }),
            })
            signal.throwIfAborted()
            this.result = result
            this.#tested = new TestedAnalytics(result, {
                // What has bars is one of these.
                assetClass: ticker.assetClass as AssetClass,
                timezone,
            })
            this.#first.resolve(this.#tested)
            this.#show(plan)
            this.#set({ state: 'ready', progress: 1 })
        } catch (error) {
            if (!signal.aborted) {
                this.#set({ state: 'failed', error })
            }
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

    async #assetOf(ticker: Instrument): Promise<Asset> {
        const { symbol, assetClass } = ticker
        const key = `${assetClass} ${symbol}`
        const known = this.#assets.get(key)
        if (known !== undefined) {
            return known
        }
        const listed = await listedAs(this.#client, ticker)
        if (assetClass === 'futures' && listed?.pointValue == null) {
            throw new UnknownValueError(
                `TradersPost does not say what a point of ${symbol} is worth.`,
            )
        }
        const asset = {
            symbol,
            minMove: Number(
                listed?.minMove ?? (assetClass === 'forex' ? 0.00001 : 0.01),
            ),
            pointValue: Number(listed?.pointValue ?? 1),
            quantityStep: assetClass === 'crypto' ? COIN_STEP : 1,
        }
        this.#assets.set(key, asset)

        return asset
    }
}

const nextDay = (day: string): string =>
    new Date(Date.parse(day) + DAY).toISOString().slice(0, 10)
