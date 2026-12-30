// Two charts of one account beside each other, and a list of what they ask the page to do. `../charts.test.ts` looks at both.
import { AccountBook, openAccounts } from '@traderspost/accounts'
import { TradingChart } from '@traderspost/chart'
import { createClient } from '@traderspost/sdk'

const client = createClient({
    baseUrl: 'http://127.0.0.1:8896',
    token: 'mock-token',
})
const { stream, accounts } = await openAccounts(client, ['write:trading:paper'])
const [account] = accounts
const book = new AccountBook(client, stream)
const asked: string[] = []
const chartOf = (symbol: string, assetClass: 'us_equity' | 'crypto') => {
    const chart = new TradingChart({
        client,
        stream,
        book,
        account,
        ticker: { symbol, assetClass, about: '' },
        key: `chart-${symbol}`,
    })
    chart.overlay.connect({
        canEdit: () => true,
        onEdit: (order, change) =>
            asked.push(`edit ${order.symbol} ${change?.limitPrice}`),
        onExit: what =>
            asked.push(
                'order' in what
                    ? `cancel ${what.order.symbol}`
                    : `close ${what.position.symbol}`,
            ),
    })
    const element = document.getElementById(symbol)
    if (element !== null) {
        chart.mount(element)
    }

    return chart
}

export const page = {
    asked,
    book,
    charts: {
        AAPL: chartOf('AAPL', 'us_equity'),
        'BTC-USD': chartOf('BTC-USD', 'crypto'),
    },
}
Object.assign(window, { page })
