// Everything behind the page. It knows nothing of React: `Page.tsx` draws what is in here and calls it.
import {
    type Account,
    AccountBook,
    Capabilities,
    isSameInstrument,
    type LiveStream,
    Notice,
    openAccounts,
    patientFetch,
    SymbolSearch,
} from '@traderspost/accounts'
import {
    type Chosen,
    pointValueOf,
    readLink,
    TradingChart,
    writeLink,
} from '@traderspost/chart'
import { Ticket, Trader } from '@traderspost/orders'
import { sentText } from '@traderspost/orders/text'
import { createClient } from '@traderspost/sdk'
import { signIn } from './sign-in.ts'

const client = createClient({ ...signIn.clientOptions, fetch: patientFetch })
export const symbols = new SymbolSearch(client)

export async function openApp(): Promise<App> {
    const { stream, accounts } = await openAccounts(client, signIn.scopes)

    return new App(stream, accounts, await readLink({ accounts, symbols }))
}

export class App {
    readonly accounts: [Account, ...Account[]]
    /** The account that is chosen, live: positions, orders, profit and balance. */
    readonly book: AccountBook
    readonly chart: TradingChart
    /** What was done, in words. */
    readonly notice = new Notice()
    /** The only way anything is sent: it asks first, in the `ReviewDialog`. */
    readonly trader: Trader
    /** The order form. */
    readonly ticket: Ticket

    constructor(
        stream: LiveStream,
        accounts: [Account, ...Account[]],
        chosen: Chosen,
    ) {
        this.accounts = accounts
        this.book = new AccountBook(client, stream)
        this.chart = new TradingChart({
            client,
            stream,
            book: this.book,
            ...chosen,
        })
        const { market, quote } = this.chart
        this.trader = new Trader(client, this.book, {
            onSent: (what, sent) => this.notice.say(sentText(what, sent)),
        })
        this.ticket = new Ticket({
            book: this.book,
            trader: this.trader,
            capabilities: new Capabilities(client, () => this.book.changed()),
            priceOf: one =>
                isSameInstrument(one, market.ticker) ? quote.price : null,
            pointValueOf: one =>
                isSameInstrument(one, market.ticker)
                    ? pointValueOf(market, quote)
                    : null,
        })
        this.#follow()
    }

    /** The person chose another account, symbol or timeframe. */
    choose(change: Partial<Chosen>): void {
        this.chart.choose(change)
        this.#follow()
    }

    /** The address and the order form go along with the chart. */
    #follow(): void {
        writeLink(this.chart.market)
        this.ticket.trade(this.chart.market.ticker).catch(console.error)
    }
}
