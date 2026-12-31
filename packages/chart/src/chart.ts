// The chart with everything it needs, put together: what is charted, its price, its state, and the trades of the account on it.
import type {
    Account,
    AccountBook,
    Instrument,
    LiveSource,
} from '@traderspost/accounts'
import type { TradersPostClient } from '@traderspost/sdk'
import { DEFAULT_LOOK, LIGHT_LOOK, type Look } from './look.ts'
import { type Chosen, Market } from './market.ts'
import { TradeOverlay } from './overlay.ts'
import { Quote } from './quote.ts'
import { ChartStatus } from './status.ts'
import { ChartTools, type ChartToolsOptions } from './tools.ts'
import { type ChartTheme, ChartView, DARK_THEME, LIGHT_THEME } from './view.ts'

export interface TradingChartOptions extends ChartToolsOptions {
    client: TradersPostClient
    stream: LiveSource
    /** The orders and positions that are drawn. The chart has it follow the account that is charted. */
    book: AccountBook
    account: Account
    ticker: Instrument
    /** One of `TIMEFRAMES`. */
    timeframe?: string
    /** Whether a stock has its bars before and after the market too. */
    isExtended?: boolean
    /** The colors and the numbers of the trades on the chart. */
    look?: Look
    /** The theme of the chart itself, as Vela takes it. */
    theme?: ChartTheme
}

export class TradingChart {
    readonly market: Market
    readonly quote: Quote
    readonly status = new ChartStatus()
    readonly book: AccountBook
    readonly overlay: TradeOverlay
    /** Its indicators, its looks, and replaying the past. */
    readonly tools: ChartTools
    #view: ChartView

    constructor({
        client,
        stream,
        book,
        account,
        ticker,
        timeframe = '5',
        isExtended = false,
        look,
        theme,
        ...rest
    }: TradingChartOptions) {
        this.book = book
        this.market = new Market({ account, ticker, timeframe, isExtended })
        this.quote = new Quote(client)
        this.overlay = new TradeOverlay({
            book,
            market: this.market,
            quote: this.quote,
            look,
        })
        this.tools = new ChartTools({
            ...rest,
            market: this.market,
            nameOf: one => this.#view.nameOf(one),
        })
        this.tools.replay.onChange(() =>
            this.overlay.showPast(this.tools.replay.state !== 'off'),
        )
        this.#view = new ChartView({
            client,
            stream,
            theme,
            market: this.market,
            quote: this.quote,
            status: this.status,
            onCreated: chart => {
                this.tools.addTo(chart)
                this.overlay.addTo(chart)
            },
            onLeave: () => this.tools.leave(),
            onShown: () => this.tools.follow(),
            // A price of the symbol before means nothing here.
            onSwitch: () => this.overlay.untap(),
        })
        book.follow(account, ticker)
    }

    /** Draws the chart in an element, which needs a height of its own. Gives how to take it out again. */
    mount(element: HTMLElement): () => void {
        const stopListening = this.overlay.listen(element)
        const unmount = this.#view.mount(element)

        return () => {
            stopListening()
            unmount()
        }
    }

    /** Charts something else: another account, symbol, timeframe or hours. */
    choose(change: Partial<Chosen>): void {
        this.market.choose(change)
        this.book.follow(this.market.account, this.market.ticker)
        this.#view.show()
    }

    /** Changes the colors of the chart and of the trades on it, as when the page gets light. */
    setColors(theme: NonNullable<ChartTheme>, look: Look): void {
        this.#view.setTheme(theme)
        this.overlay.setLook(look)
    }

    /** The colors of the kit, for a light page or a dark one. */
    setLight(isLight: boolean): void {
        this.setColors(
            isLight ? LIGHT_THEME : DARK_THEME,
            isLight ? LIGHT_LOOK : DEFAULT_LOOK,
        )
    }

    /** Shows the bars from one moment to another, in milliseconds, and reads them first when they are far back. */
    lookAt(range: { from: number; to: number }): void {
        this.#view.lookAt(range)
    }

    /** Starts over, after a problem. */
    retry(): void {
        this.#view.retry()
    }
}
