// The smallest page with a live chart: the candles, the position on it, and its price and profit above it.
import { AccountBook, openAccounts } from '@traderspost/accounts'
import { TradingChart } from '@traderspost/chart'
import { createClient } from '@traderspost/sdk'

// The mock that `start.ts` runs. With an account of your own, leave out `baseUrl` and give your own token.
const client = createClient({
    baseUrl: 'http://127.0.0.1:8898',
    token: 'mock-token',
})
const byId = (id: string): HTMLElement => {
    const element = document.getElementById(id)
    if (element === null) {
        throw new Error(`index.html has no element with the id "${id}".`)
    }

    return element
}

const { stream, accounts } = await openAccounts(client, ['read:trading'])
const book = new AccountBook(client, stream)
const chart = new TradingChart({
    client,
    stream,
    book,
    account: accounts[0],
    ticker: { symbol: 'BTC-USD', assetClass: 'crypto', about: 'Bitcoin' },
})
chart.mount(byId('chart'))

chart.quote.onChange(() => {
    const text = chart.quote.text
    byId('price').textContent = text ? `${text.price} ${text.change}` : ''
})
book.onChange(() => {
    const [position] = book.positions.values()
    const profit = position && book.profitOf(position)
    byId('profit').textContent = profit
        ? `Open profit ${profit.toFixed(2)}`
        : ''
})
