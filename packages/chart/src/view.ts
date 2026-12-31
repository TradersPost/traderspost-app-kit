// The chart itself: Vela with the bars of what is in `market`, another feed when the first one fails, and the tries after that.
import { createTheme, Vela } from '@luxalgo/vela'
import {
    type Feed,
    isAwayNow,
    type LiveSource,
    OWN_CLASSES,
    PAGE_BARS,
} from '@traderspost/accounts'
import type { TickerAssetClass, TradersPostClient } from '@traderspost/sdk'
import type { Compared } from './chart-kept.ts'
import type { Market } from './market.ts'
import { loadOlderOnScroll, type Range } from './older.ts'
import { type ChartProvider, providerOf } from './provider.ts'
import type { Quote } from './quote.ts'
import { type ChartStatus, problemOf } from './status.ts'

/** How long a broker has for the first bars of a chart when TradersPost has them too. */
const PATIENCE_MS = 8_000
/** When a chart that only the broker has is tried again by itself. */
const RETRY_MS = [5_000, 15_000, 30_000]

/** A theme as Vela takes it: what `createTheme` makes, or the name of one it knows. */
export type ChartTheme = NonNullable<
    ConstructorParameters<typeof Vela>[1]
>['theme']

/** The theme of the chart for a dark page and for a light one, in the colors of `@traderspost/react`. */
export const DARK_THEME = createTheme({
    base: 'dark',
    accent: '#33a5f2',
    colors: { background: '#0e141a' },
})
export const LIGHT_THEME = createTheme({
    base: 'light',
    accent: '#0a74ca',
    colors: { background: '#ffffff' },
})

interface ChartViewOptions {
    client: TradersPostClient
    theme?: ChartTheme | undefined
    stream: LiveSource
    market: Market
    quote: Quote
    status: ChartStatus
    /** The chart is there, once: what draws on it can be added. */
    onCreated: (chart: Vela) => void
    /** The chart is about to go. */
    onLeave: () => void
    /** Another market is charted from now on. */
    onShown: () => void
    /** Something else is about to be charted. */
    onSwitch: () => void
}

export class ChartView {
    #on: ChartViewOptions
    /** Where the chart goes, or null while the page has no place for it. */
    #element: HTMLElement | null = null
    #chart: Vela | null = null
    #older: ReturnType<typeof loadOlderOnScroll> | null = null
    /** What to show as soon as there is a chart. */
    #wanted: Range | null = null
    #providers = new Map<string, ChartProvider>()
    /** The provider, market and timeframe that are shown. */
    #shown = ''
    /** The market whose price is in the header. */
    #quoted = ''
    #tries = 0
    #theme: NonNullable<ChartTheme>
    #assetClasses = new Map<string, TickerAssetClass>()
    #stopKeeping = () => {}

    constructor(options: ChartViewOptions) {
        this.#on = options
        this.#theme = options.theme ?? DARK_THEME
    }

    /** Puts the chart in the page, and gives how to take it out again. */
    mount(element: HTMLElement): () => void {
        this.#element = element
        this.show()

        return () => {
            this.#element = null
            this.#on.onLeave()
            this.#stopKeeping()
            this.#chart?.destroy()
            this.#chart = null
            this.#older = null
            this.#providers.clear()
            this.#shown = ''
            this.#quoted = ''
        }
    }

    /** Charts what is in `market`, unless that is there already. */
    show(): void {
        const { market, quote, status } = this.#on
        if (this.#element === null) {
            return
        }
        const { account, feed, ticker, timeframe } = market
        const provider = this.#providerOf(feed, ticker)
        const instrument = [feed.name, ticker.symbol, ticker.assetClass].join()
        const wanted = [provider, instrument, timeframe].join()
        // Two accounts can have the same feed.
        if (wanted === this.#shown) {
            return
        }
        this.#shown = wanted
        this.#on.onSwitch()
        status.set({ link: 'loading', problem: null })
        if (instrument !== this.#quoted) {
            this.#quoted = instrument
            quote.load(account, feed, ticker)
        }
        const next = {
            symbol: `${provider}:${ticker.symbol}`,
            timeframe,
            // Vela reads nothing again for a market it was asked for before, so each try asks for one bar more.
            bars: PAGE_BARS + this.#tries,
        }
        this.#chart ??= this.#create(this.#element, next)
        this.#older?.reset()
        this.#register(provider, feed, ticker)
        this.#chart.setMarket(next)
        this.#on.onShown()
    }

    /** Goes to a time of the past, and reads the bars up to there. */
    lookAt(range: Range): void {
        if (this.#older === null) {
            this.#wanted = range
        } else {
            this.#older.reach(range)
        }
    }

    /** Vela keeps the bars it has by provider and symbol, and knows nothing of stock hours: those have a provider of their own. */
    #providerOf(feed: Feed, ticker: Compared): string {
        return `${feed.name}${this.#sessionOf(ticker) === 'extended' ? 'extended' : ''}`
    }

    #sessionOf({ assetClass }: Compared): 'regular' | 'extended' {
        return assetClass === 'us_equity' && this.#on.market.isExtended
            ? 'extended'
            : 'regular'
    }

    #register(name: string, feed: Feed, ticker: Compared): void {
        this.#assetClasses.set(ticker.symbol, ticker.assetClass)
        if (!this.#providers.has(name)) {
            const data = this.#provider(name, feed, this.#sessionOf(ticker))
            this.#providers.set(name, data)
            this.#chart?.data.registerProvider(name, data)
        }
    }

    /** What Vela calls a symbol that is compared with the charted one. TradersPost has the bars of those it knows, whatever the broker has. */
    nameOf(ticker: Compared): string {
        const { account, feed } = this.#on.market
        const own = OWN_CLASSES.includes(ticker.assetClass)
            ? account.feeds.find(one => one.account === undefined)
            : undefined
        const from = own ?? feed
        const provider = this.#providerOf(from, ticker)
        this.#register(provider, from, ticker)

        return `${provider}:${ticker.symbol}`
    }

    /** Vela stops the live bars while it shows the past. The price beside the chart goes on. */
    #keepPrice(): void {
        const { feed, ticker, timeframe } = this.#on.market
        const provider = this.#providers.get(this.#providerOf(feed, ticker))
        this.#stopKeeping()
        this.#stopKeeping =
            provider?.subscribe?.(ticker.symbol, timeframe, () => {}) ??
            (() => {})
    }

    setTheme(theme: NonNullable<ChartTheme>): void {
        this.#theme = theme
        this.#chart?.setTheme(theme)
    }

    /** Starts over with the account's own feed. */
    retry(): void {
        this.#tries++
        this.#shown = ''
        this.#quoted = ''
        this.#on.market.startOver()
        for (const provider of this.#providers.values()) {
            provider.forget()
        }
        this.show()
    }

    #create(
        element: HTMLElement,
        first: { symbol: string; timeframe: string; bars: number },
    ): Vela {
        const chart = new Vela(element, {
            ...first,
            live: true,
            theme: this.#theme,
            // It is one of the indicators, which the person can take away for good.
            volume: false,
        })
        this.#chart = chart
        chart.on('replay:start', () => this.#keepPrice())
        chart.on('replay:end', () => this.#stopKeeping())
        chart.renderer.applyConfig({
            timeScale: {
                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            },
        })
        this.#on.onCreated(chart)
        this.#older = loadOlderOnScroll(chart, isLoadingOlder =>
            this.#on.status.set({ isLoadingOlder }),
        )
        if (this.#wanted !== null) {
            this.#older.reach(this.#wanted)
            this.#wanted = null
        }
        if (matchMedia('(width <= 640px)').matches) {
            // The drawing tools take a seventh of a phone's width. Its own button brings them back.
            element.querySelector<HTMLElement>('.vela-dtb-collapse')?.click()
        }

        return chart
    }

    #provider(
        name: string,
        feed: Feed,
        session: 'regular' | 'extended',
    ): ChartProvider {
        const { client, stream, market, quote, status } = this.#on
        const isShown = (symbol: string) =>
            this.#shown.startsWith(`${name},`) &&
            symbol === market.ticker.symbol

        return providerOf(client, stream, feed, session, {
            onBar: (bar, symbol) => {
                if (isShown(symbol)) {
                    quote.traded(bar)
                }
            },
            onLink: (link, symbol) => {
                if (isShown(symbol)) {
                    status.set({ link })
                }
            },
            onFailure: (error, symbol) => {
                if (isShown(symbol)) {
                    this.#failed(error)
                }
            },
            patience: () =>
                feed.account !== undefined && market.ownFeed !== null
                    ? PATIENCE_MS
                    : null,
            assetClassOf: symbol => this.#assetClasses.get(symbol),
        })
    }

    #failed(error: unknown): void {
        const { market, status } = this.#on
        const { feed, retries } = market
        if (market.fallBack(error)) {
            // Vela is still in the read that failed.
            setTimeout(() => this.show())

            return
        }
        const wait =
            feed.account !== undefined && isAwayNow(error)
                ? RETRY_MS[retries]
                : undefined
        status.set({
            link: 'none',
            problem: problemOf(error, market, wait !== undefined),
        })
        if (wait === undefined) {
            return
        }
        const failed = this.#shown
        setTimeout(() => {
            // Not when something else is charted by now, or it was tried by hand.
            if (this.#shown === failed && status.problem !== null) {
                this.retry()
                market.retries = retries + 1
            }
        }, wait)
    }
}
