// Runs the page and the mock it calls: `npm run example:components`.
import { startMock } from '@traderspost/mock'
import { createServer } from 'vite'

const mock = await startMock({
    port: 8892,
    accounts: [
        {
            broker: 'traderspost',
            mode: 'paper',
            positions: [
                { symbol: 'AAPL', quantity: 40, daysAgo: 9 },
                { symbol: 'MSFT', quantity: -15, daysAgo: 4 },
                { symbol: 'BTC-USD', quantity: 0.5, daysAgo: 12 },
            ],
        },
        {
            broker: 'alpaca',
            mode: 'paper',
            name: 'New strategy',
            positions: [{ symbol: 'NVDA', quantity: 25, daysAgo: 2 }],
        },
        {
            broker: 'tradovate',
            mode: 'paper',
            name: 'Index futures',
            positions: [{ symbol: 'MNQ', quantity: 2, daysAgo: 0.1 }],
        },
    ],
})
const { broker } = mock.at('traderspost')
// One that waits, one that is filled and one that is canceled.
broker.send({
    symbol: 'AAPL',
    side: 'sell',
    order_type: 'limit',
    quantity: '10',
    limit_price: '900',
})
broker.send({
    symbol: 'AAPL',
    side: 'buy',
    order_type: 'market',
    quantity: '5',
})
broker.cancel(
    broker.send({
        symbol: 'MSFT',
        side: 'buy',
        order_type: 'limit',
        quantity: '15',
        limit_price: '100',
    }),
)
const page = await createServer({
    root: import.meta.dirname,
    server: { host: '127.0.0.1', port: 8893 },
})
await page.listen()
page.printUrls()
