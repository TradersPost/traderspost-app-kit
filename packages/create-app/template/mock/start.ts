// Runs the app on invented accounts: `npm run demo`. With `--built` it is the app as `npm run build` makes it, for the browser tests.
import { startMock } from '@traderspost/mock'
import { build, createServer, preview } from 'vite'

const { url } = await startMock({
    port: Number(process.env.MOCK_PORT ?? 8907),
    // Change them to try what your app is for. Without `accounts` there is one at each broker the mock knows.
    accounts: [
        {
            broker: 'traderspost',
            mode: 'paper',
            positions: [
                { symbol: 'AAPL', quantity: 40, daysAgo: 9 },
                { symbol: 'BTC-USD', quantity: 0.5, daysAgo: 12 },
            ],
        },
        {
            broker: 'tradovate',
            mode: 'paper',
            name: 'Index futures',
            positions: [{ symbol: 'MNQ', quantity: 2, daysAgo: 0.1 }],
        },
        {
            broker: 'alpaca',
            mode: 'live',
            name: 'Long term',
            positions: [{ symbol: 'NVDA', quantity: 25, daysAgo: 30 }],
        },
    ],
})
process.env.VITE_TRADERSPOST_API = url
if (process.argv.includes('--built')) {
    const outDir = 'dist-mock'
    await build({ build: { outDir }, logLevel: 'warn' })
    await preview({ build: { outDir } })
} else {
    const page = await createServer()
    await page.listen()
}
console.log(`
  The app runs on invented accounts and prices. Nothing in it is real.

  Open http://127.0.0.1:8906
`)
