// Several charts side by side, of the same account. One of them is the active one: what is chosen and traded is about that.

import type { Vela } from '@luxalgo/vela'
import {
    type Account,
    type Instrument,
    readStored,
    Store,
    writeStored,
} from '@traderspost/accounts'
import type { TradingChart } from './chart.ts'
import { isRecord } from './chart-kept.ts'
import { type Chosen, TIMEFRAMES } from './market.ts'

export const GRID_LAYOUTS = [
    ['1', 'One chart', 1],
    ['2h', 'Two side by side', 2],
    ['2v', 'Two stacked', 2],
    ['4', 'Four charts', 4],
] as const
export type GridLayout = (typeof GRID_LAYOUTS)[number][0]

/** What one of the charts shows besides the account, which is the same for all. */
export type GridChart = Pick<Chosen, 'ticker' | 'timeframe' | 'isExtended'>

const chartIn = (one: unknown): GridChart | null => {
    const { ticker, timeframe, isExtended } = isRecord(one) ? one : {}

    return isRecord(ticker) &&
        typeof ticker.symbol === 'string' &&
        typeof ticker.assetClass === 'string' &&
        typeof timeframe === 'string' &&
        Object.hasOwn(TIMEFRAMES, timeframe)
        ? {
              ticker: {
                  about: '',
                  ...(ticker as Partial<Instrument>),
              } as Instrument,
              timeframe,
              isExtended: isExtended === true,
          }
        : null
}

export class ChartGrid extends Store {
    layout: GridLayout = '1'
    /** Whether the charts move together: the time under the pointer, and what part of the past is shown. */
    isLinked = true
    /** All there are. Those after what the layout has room for are not shown. */
    all: [TradingChart, ...TradingChart[]]
    active: TradingChart
    #make: (
        chosen: GridChart & { account: Account; key: string },
    ) => TradingChart
    #key: string
    #kept: (GridChart | null)[] = []
    /** The one that the person moves. The others follow. */
    #leader: TradingChart | null = null
    #linked = new Map<TradingChart, Vela | null>()

    /**
     * `first` is the chart that is always there. `make` makes one more, with the same account, and does with it what your app did with the
     * first, as `overlay.connect`. Hand its `key` to the chart, so that each remembers its own indicators.
     */
    constructor({
        first,
        make,
        key = 'traderspost-grid',
    }: {
        first: TradingChart
        make: (
            chosen: GridChart & { account: Account; key: string },
        ) => TradingChart
        key?: string
    }) {
        super()
        this.#key = key
        this.#make = make
        this.all = [first]
        this.active = first
        this.#follow(first)
        const kept = readStored(key)
        const { layout, isLinked, charts } = isRecord(kept) ? kept : {}
        this.isLinked = isLinked !== false
        this.#kept = Array.isArray(charts) ? charts.map(chartIn) : []
        const isLayout = GRID_LAYOUTS.some(([one]) => one === layout)
        if (isLayout) {
            this.layout = layout as GridLayout
            this.#fill()
        }
    }

    /** Those that are shown. */
    get charts(): TradingChart[] {
        return this.all.slice(0, this.#size)
    }

    get #size(): number {
        return GRID_LAYOUTS.find(([one]) => one === this.layout)?.[2] ?? 1
    }

    setLayout(layout: GridLayout): void {
        this.layout = layout
        this.#fill()
        if (!this.charts.includes(this.active)) {
            this.activate(this.all[0])
        }
        this.#keep()
    }

    setLinked(isLinked: boolean): void {
        this.isLinked = isLinked
        if (!isLinked) {
            for (const { tools } of this.all) {
                tools.vela?.renderer.setExternalCrosshair(null)
            }
        }
        this.#keep()
    }

    /** What is chosen and traded is about this chart from now on. */
    activate(chart: TradingChart): void {
        if (chart !== this.active) {
            this.active = chart
            const { account, ticker } = chart.market
            chart.book.follow(account, ticker)
            this.changed()
        }
    }

    /** Charts something else in the active chart. Another account is that of all. */
    choose(change: Partial<Chosen>): void {
        const { account } = change
        if (account !== undefined) {
            for (const chart of this.all) {
                if (chart !== this.active) {
                    chart.choose({ account })
                }
            }
        }
        this.active.choose(change)
        this.changed()
    }

    #fill(): void {
        const [first] = this.all
        const { account, ticker, timeframe, isExtended } = first.market
        while (this.all.length < this.#size) {
            const at = this.all.length - 1
            const chart = this.#make({
                account,
                key: `${this.#key}-${at + 2}`,
                ...(this.#kept[at] ?? { ticker, timeframe, isExtended }),
            })
            this.all.push(chart)
            this.#follow(chart)
        }
        // The book reads the past orders of the symbol it was last told of.
        this.active.book.follow(account, this.active.market.ticker)
    }

    #follow(chart: TradingChart): void {
        chart.market.onChange(() => this.#keep())
        chart.tools.onChange(() => {
            const { vela } = chart.tools
            if (vela !== this.#linked.get(chart)) {
                this.#linked.set(chart, vela)
                if (vela !== null) {
                    this.#link(chart, vela)
                }
            }
        })
    }

    #link(chart: TradingChart, vela: Vela): void {
        const others = () =>
            this.isLinked
                ? this.charts.flatMap(one =>
                      one === chart || one.tools.vela === null
                          ? []
                          : [one.tools.vela],
                  )
                : []
        vela.renderer.onCrosshairMove(({ time }) => {
            if (time !== null) {
                this.#leader = chart
            }
            if (this.#leader === chart) {
                for (const other of others()) {
                    other.renderer.setExternalCrosshair(time)
                }
            }
        })
        vela.on('viewport:changed', range => {
            if (this.#leader === chart) {
                for (const other of others()) {
                    other.setVisibleRange(range)
                }
            }
        })
    }

    #keep(): void {
        const { layout, isLinked, all } = this
        const shown = all.slice(1).map(({ market }) => ({
            ticker: market.ticker,
            timeframe: market.timeframe,
            isExtended: market.isExtended,
        }))
        writeStored(this.#key, {
            layout,
            isLinked,
            charts: [...shown, ...this.#kept.slice(shown.length)],
        })
        this.changed()
    }
}
