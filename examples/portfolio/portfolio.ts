// A live portfolio in the terminal, on invented accounts: `npm run example:portfolio`. With `--once` it stops after the first table.
import { AccountBook, openAccounts } from '@traderspost/accounts'
import { startMock } from '@traderspost/mock'
import { createClient } from '@traderspost/sdk'

const mock = await startMock({
    accounts: [
        {
            broker: 'alpaca',
            mode: 'paper',
            positions: [
                { symbol: 'AAPL', quantity: 10 },
                { symbol: 'BTC-USD', quantity: 0.5 },
            ],
        },
    ],
})
// With an account of your own, leave out `baseUrl` and give your own token.
const client = createClient({ baseUrl: mock.url, token: mock.token })

const { stream, accounts } = await openAccounts(client, ['read:trading'])
const book = new AccountBook(client, stream)
book.follow(accounts[0])

const timer = setInterval(() => {
    const worth = book.balance.now
    // Prices come over the stream, a moment after the positions.
    if (worth === null || book.prices.size < book.positions.size) {
        return
    }
    console.log(
        `${book.account.label}: ${worth.value.toFixed(2)}, open profit ${worth.open?.toFixed(2) ?? 'unknown'}`,
    )
    console.table(
        [...book.positions.values()].map(position => ({
            symbol: position.symbol,
            side: position.side,
            quantity: position.quantity,
            price: book.priceOf(position),
            profit: book.profitOf(position)?.toFixed(2),
        })),
    )
    if (process.argv.includes('--once')) {
        clearInterval(timer)
        process.exit()
    }
}, 1_000)
