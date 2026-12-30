// The chart with everything it needs, put together: what is charted, its price, its state, and the trades of the account on it.
import type {
    Account,
    AccountBook,
    Instrument,
    LiveStream,
} from '@traderspost/accounts'
import type { TradersPostClient } from '@traderspost/sdk'
import type { Look } from './look.ts'
import { type Chosen, Market } from './market.ts'
import { TradeOverlay } from './overlay.ts'
import { Quote } from './quote.ts'
import { ChartStatus } from './status.ts'
import { type ChartTheme, ChartView } from './view.ts'

export interface TradingChartOptions {
    client: TradersPostClient
    stream: LiveStream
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
        this.#view = new ChartView({
            client,
            stream,
            theme,
            market: this.market,
            quote: this.quote,
            status: this.status,
            onCreated: chart => this.overlay.addTo(chart),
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

    /** Starts over, after a problem. */
    retry(): void {
        this.#view.retry()
    }
}
