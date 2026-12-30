// The page of the browser tests, and the mock it calls.
import { startMock } from '@traderspost/mock'
import { createServer } from 'vite'

const mock = await startMock({
    port: 8896,
    accounts: [
        {
            broker: 'traderspost',
            mode: 'paper',
            positions: [
                { symbol: 'AAPL', quantity: 10 },
                { symbol: 'BTC-USD', quantity: 0.5 },
            ],
        },
    ],
})
mock.at('traderspost').broker.send({
    symbol: 'BTC-USD',
    side: 'buy',
    order_type: 'limit',
    quantity: '1',
    limit_price: String(Math.round(priceOf('BTC-USD') * 0.9995)),
})
const server = await createServer({
    root: `${import.meta.dirname}/page`,
    server: { host: '127.0.0.1', port: 8897, strictPort: true },
})
await server.listen()

function priceOf(symbol: string): number {
    return Number(mock.at('traderspost').broker.position(symbol)?.current_price)
}
