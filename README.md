# TradersPost App Kit

**The logic for your trading app. You bring the design.**

Open source building blocks for apps on [TradersPost](https://traderspost.io), for any broker it supports. They do the parts that are hard to get
right, such as live positions, profit, balances and a chart with your trades on it. You decide how it goes together and how it looks.

[![CI](https://github.com/TradersPost/traderspost-app-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/TradersPost/traderspost-app-kit/actions/workflows/ci.yml)

| Package                                      | What it does                                                                    |
| -------------------------------------------- | ------------------------------------------------------------------------------- |
| [`@traderspost/accounts`](packages/accounts) | Keeps the positions, orders, profit and balances of one or all accounts, live   |
| [`@traderspost/chart`](packages/chart)       | A live chart that shows them, with orders that can be dragged                   |
| [`@traderspost/orders`](packages/orders)     | An order form without its screen, orders that are sent once, and a copier       |
| [`@traderspost/react`](packages/react)       | The sign-in page, the account menu, the order review, totals and more for React |
| [`@traderspost/sign-in`](packages/sign-in)   | "Sign in to TradersPost" for a page in the browser, without a server or secret  |
| [`@traderspost/vite`](packages/vite)         | The build of a page that has tokens in it: a content security policy and more   |
| [`@traderspost/mock`](packages/mock)         | A pretend TradersPost API with invented accounts, to build against and to test  |

They build on the [TradersPost TypeScript SDK](https://github.com/TradersPost/traderspost-typescript-sdk), which calls the API. Only `react`
needs React, and only `vite` needs Vite. For a whole app to start from, fork the
[chart demo](https://github.com/TradersPost/traderspost-chart-demo), the
[portfolio demo](https://github.com/TradersPost/traderspost-portfolio-demo), the
[scalping demo](https://github.com/TradersPost/traderspost-scalping-demo) or the
[copier demo](https://github.com/TradersPost/traderspost-copier-demo), which are made with them.

> **Not trading advice.** The kit shows accounts and tells your app what a person wants to do. An order is only sent after your
> app showed it and the person said yes, or by a tap or a copy when the person turned that on. What your app does with that is up to you: test it with the mock and a paper account first.

## Try it

You need [Node](https://nodejs.org) 24 or newer, and no account:

```bash
git clone https://github.com/TradersPost/traderspost-app-kit.git
cd traderspost-app-kit
npm ci
npm run example:portfolio   # all accounts live in the terminal
npm run example:order       # an order sized by its risk, previewed and confirmed
npm run example:chart       # a live chart in the browser
npm run example:components  # the React components on one page
npm run example:sign-in     # a page that people sign in to
```

## The idea in a few lines

```ts
import { AccountBook, openAccounts } from '@traderspost/accounts'
import { TradingChart } from '@traderspost/chart'
import { createClient, Scope } from '@traderspost/sdk'
import { SignIn } from '@traderspost/sign-in'

const signIn = new SignIn({ appName: 'My trading app' })
await signIn.resume()
if (!signIn.isSignedIn) {
    // In your app: when the person presses your button.
    await signIn.start([Scope.ReadAccount, Scope.ReadTrading])
}

const client = createClient(signIn.clientOptions)
const { stream, accounts } = await openAccounts(client, signIn.scopes)

// The account, live: positions, orders, profit and balance.
const book = new AccountBook(client, stream)

// The chart, with the trades of that account on it.
const chart = new TradingChart({
    client,
    stream,
    book,
    account: accounts[0],
    ticker: { symbol: 'AAPL', assetClass: 'us_equity', about: 'Apple' },
})
chart.mount(document.querySelector('#chart'))

book.onChange(() => drawYourOwnList(book.positions, book.balance.now))
```

What changes is a `Store`: it has the values, and `onChange(listener)` tells of each change and gives how to stop. That fits React's
`useSyncExternalStore`, Vue, Svelte and plain JavaScript.

## Good to know

- **Prices are those of the last trade,** as in TradersPost itself. A position in something that did not trade keeps the value its broker gave.
- **Nothing is polled** that the API streams. Positions and orders are read once, and then the stream tells of changes. Only when a broker has
  candles and no stream of them, the newest are read every 5 seconds.
- **Versions start with 0.** Until 1.0 a new minor version can change how something is used. Its changelog says what to do.
- **The public API is not open to everyone yet.** Until it is, use the mock. The [documentation](https://docs.traderspost.io) has the news.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), and [SECURITY.md](SECURITY.md) for security problems.

## License

[Apache 2.0](LICENSE). The chart is drawn by [Vela](https://velacharts.dev) of LuxAlgo, which asks for its mark to stay on every chart: see
[NOTICE](NOTICE).
