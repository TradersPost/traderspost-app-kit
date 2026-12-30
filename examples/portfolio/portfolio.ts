// All accounts live in the terminal, on invented ones: `npm run example:portfolio`. With `--once` it stops after the first table.
import { openAccounts, Portfolio } from '@traderspost/accounts'
import { amountText, priceText, profitText } from '@traderspost/accounts/text'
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
        {
            broker: 'tradovate',
            mode: 'paper',
            positions: [{ symbol: 'MNQ', quantity: -2 }],
        },
    ],
})
// With an account of your own, leave out `baseUrl` and give your own token.
const client = createClient({ baseUrl: mock.url, token: mock.token })

const { stream, accounts } = await openAccounts(client, ['read:trading'])
const portfolio = new Portfolio(client, stream, accounts)

const timer = setInterval(() => {
    const books = portfolio.of('paper')
    const holdings = portfolio.holdings(books)
    // Prices come over the stream, a moment after the positions.
    if (
        books.some(({ balance }) => balance.now === null) ||
        holdings.some(({ price }) => price === null)
    ) {
        return
    }
    for (const { currency, value, open } of portfolio.totals(books)) {
        console.log(
            `${books.length} accounts: ${priceText(value)} ${currency}, open profit ${profitText(open)}`,
        )
    }
    console.table(
        holdings.map(({ symbol, quantity, price, profit, parts }) => ({
            symbol,
            quantity: amountText(quantity),
            price,
            profit: profitText(profit),
            in: parts.map(({ book }) => book.account.label).join(', '),
        })),
    )
    if (process.argv.includes('--once')) {
        clearInterval(timer)
        process.exit()
    }
}, 1_000)
