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
                { symbol: 'AAPL', quantity: 10 },
                { symbol: 'BTC-USD', quantity: 0.5 },
            ],
        },
        { broker: 'alpaca', mode: 'paper' },
        { broker: 'tradovate', mode: 'paper' },
    ],
})
mock.at('traderspost').broker.send({
    symbol: 'AAPL',
    side: 'sell',
    order_type: 'limit',
    quantity: '10',
    limit_price: '900',
})
const page = await createServer({
    root: import.meta.dirname,
    server: { host: '127.0.0.1', port: 8893 },
})
await page.listen()
page.printUrls()
