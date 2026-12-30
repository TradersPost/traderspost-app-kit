// Runs the page and the mock it calls: `npm run example:chart`.
import { startMock } from '@traderspost/mock'
import { createServer } from 'vite'

await startMock({
    port: 8898,
    accounts: [
        {
            broker: 'alpaca',
            mode: 'paper',
            positions: [{ symbol: 'BTC-USD', quantity: 0.5 }],
        },
    ],
})
const page = await createServer({
    root: import.meta.dirname,
    server: { host: '127.0.0.1' },
})
await page.listen()
page.printUrls()
