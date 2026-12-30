// Runs the page and the mock it signs in to: `npm run example:sign-in`.
import { startMock } from '@traderspost/mock'
import { createServer } from 'vite'

await startMock({ port: 8894 })
const page = await createServer({
    root: import.meta.dirname,
    server: { host: '127.0.0.1', port: 8895, strictPort: true },
})
await page.listen()
page.printUrls()
