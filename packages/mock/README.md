# @traderspost/mock

A pretend TradersPost API that runs on your computer, with invented accounts, prices and orders. Build your app without an account, and test it
without a broker. It works with an app in any language. Part of the [TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

```bash
npx https://github.com/TradersPost/traderspost-app-kit/releases/download/v0.26.1/mock.tgz
```

The packages are not on npm yet. Once they are, it is `npx @traderspost/mock`.

Then point the SDK at it:

```ts
import { createClient } from '@traderspost/sdk'

const client = createClient({
    baseUrl: 'http://127.0.0.1:8898',
    token: 'mock-token',
})
```

It fills orders at prices that move, streams every change, and has the sign-in of TradersPost too, with a page that only asks "Allow" or
"Refuse". It listens on `127.0.0.1` only. Everything in it is gone when it stops.

## In a test

```ts
import { startMock } from '@traderspost/mock'

const mock = await startMock({
    accounts: [
        {
            broker: 'alpaca',
            mode: 'paper',
            cash: 5_000,
            positions: [
                { symbol: 'AAPL', quantity: 10, averageEntryPrice: 200 },
                // Opened at the price of that day.
                { symbol: 'MSFT', quantity: -5, daysAgo: 3 },
            ],
        },
        { broker: 'alpaca', mode: 'paper', name: 'A second one' },
    ],
})
const client = createClient({ baseUrl: mock.url, token: mock.token })

// What your app did, as the broker has it.
mock.at('alpaca').broker.orders()

await mock.close()
```

Without `accounts` there is one each at `traderspost`, `coinbase`, `alpaca`, `ts` (TradeStation) and `tradovate`. There are five more brokers for
accounts of your own: `tradier` for options, `ibkr`, `kraken`, `oanda` for currencies, and `topstep`, a prop firm. They differ as the real ones do:
in the types of order they take, what they charge, and Tradovate shares no market data.

An account can also be a cash account (`type: 'cash'`), have `orders` in any state, share a `login` with another one, be turned off (`isOff`) or
have no results yet (`isNew`). `strategies` takes what the customer automates, with its subscriptions and earlier signals.

## Scenarios

A scenario is what the mock is like: who the customer is, how the market and the brokers are, and what goes wrong. Choose one at the start:

```ts
const mock = await startMock({ scenario: 'everything' })
```

And another one while your app runs, to see what it does:

```ts
mock.play('broker-down')
mock.scenario // { name: 'broker-down', title: 'Brokers do not answer', description: '…' }
mock.reset() // Starts it over
```

| Name                 | What it is like                                                                                                                     |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `default`            | The accounts that the mock was started with, and nothing goes wrong.                                                                |
| `everything`         | An account of every kind, with positions, orders in every state, strategies, signals and trades.                                    |
| `new-person`         | Somebody who just signed up, with one untouched paper account and no strategy, order or result.                                     |
| `no-broker`          | There is no account at all until one is connected.                                                                                  |
| `empty-accounts`     | A paper and a live account without money, positions, orders or results.                                                             |
| `connection-lost`    | The sign-in at one broker is over, so its account cannot be read or traded until it is connected again.                             |
| `broker-down`        | TradersPost works, but every request to a broker fails and no order or position streams.                                            |
| `market-closed`      | It is a Saturday: only crypto trades, other prices stand still, and orders wait for the market to open.                             |
| `market-hours`       | Every market opens and closes as the real one does, with its holidays. Prices stand still while it is closed, and orders wait.      |
| `fast-market`        | Prices move by a percent and more within minutes.                                                                                   |
| `crash`              | Every market falls by about a tenth, most of it in the first minutes.                                                               |
| `halted`             | AAPL does not trade: its price stands still, and orders in it wait.                                                                 |
| `losing-day`         | The accounts lost a large part of their value today, and have losing positions open.                                                |
| `daily-limit`        | After a losing day no account can open a position until the end of the session. Positions can still be closed.                      |
| `slow-api`           | Every answer takes three seconds.                                                                                                   |
| `api-errors`         | Calls fail for a while and then work again: four answer 500 after every four that work.                                             |
| `api-down`           | Every call answers 503, and there are no streams.                                                                                   |
| `stream-drops`       | Every ten seconds something breaks: in turn the line to the brokers, the connection with a goodbye, and the connection without one. |
| `stream-unavailable` | The API answers, but no stream can be opened, so that an app has to ask for what is new.                                            |
| `rate-limited`       | Only five calls work in ten seconds. The others answer 429 and say how long to wait.                                                |
| `sign-in-expired`    | Every token from before is over and cannot be renewed, so the person has to sign in again.                                          |
| `read-only`          | The app may look at everything, but may not trade or change anything.                                                               |
| `no-live-trading`    | The app may trade in paper accounts only, and sees the live ones.                                                                   |
| `billing-stopped`    | The plan of the customer ended, and every call answers 402.                                                                         |
| `orders-rejected`    | The broker rejects every order: market orders at once, the others after it took them.                                               |
| `partial-fills`      | Orders fill in three parts, a second or more apart.                                                                                 |
| `orders-wait`        | Every order stays open, so that it can be changed and canceled.                                                                     |
| `delayed-quotes`     | Quotes are fifteen minutes old, and say so.                                                                                         |
| `many-accounts`      | Forty accounts at ten brokers, with thousands of trades to page through.                                                            |

`SCENARIOS` has this list in code, each with a `name`, a `title` and a `description`, for a menu of your own. What was done stays when you switch,
unless one of the two scenarios has accounts or a market of its own. Open streams are closed with a `goodbye`, and the SDK opens them again.

A program in another language, or a button in your app, uses the same with HTTP. It needs no token:

```bash
curl http://127.0.0.1:8898/mock/scenarios
curl -X PUT http://127.0.0.1:8898/mock/scenario -d '{"name":"crash"}'
curl -X POST http://127.0.0.1:8898/mock/reset
```

Each answers with the `current` name, the time `now` in the market, and the `scenarios`.

## Another day

The market of the mock can start at a moment in the past, and its time can go faster. An hour of trading is then over in a minute:

```ts
const mock = await startMock({
    market: { from: '2026-03-02T14:30Z', speed: 60 },
})
```

Everything trades at any hour from the day that the market starts on, also on a weekend, so that there is always something to see. The clock and the
calendar say the same. The days before it have their real hours. With `market: { hours: 'real' }`, or in the scenario `market-hours`, all days have
their real hours and holidays: prices stand still outside of them, and orders wait.

It can also play back prices that were real once. Give it bars of one minute, the oldest first. Orders then fill at those prices. Mind what the
source of your data allows.

```ts
const mock = await startMock({
    market: {
        from: '2026-03-02T14:30Z',
        recordings: [{ symbol: 'AAPL', bars }],
    },
})
```

Only the market goes by this time. A sign-in and a connection still last as long as they do today, and the clock of your app stays as it is. All
mocks in one program share one market.

## From outside of the app

An app often starts the mock itself. These in its environment change that mock, and the app does not have to know:

| Variable                  | What it does                                                                 |
| ------------------------- | ---------------------------------------------------------------------------- |
| `MOCK_FROM`, `MOCK_SPEED` | `from` and `speed` of the market                                             |
| `MOCK_HOURS`              | `hours` of the market                                                        |
| `MOCK_RECORDINGS`         | A JSON file with the recordings                                              |
| `MOCK_SCENARIO`           | The name of the scenario that it starts with                                 |
| `MOCK_URL`                | The address that the app gets, for a proxy that you put in front of the mock |

## What it is not

It has every call of the SDK and every message of the streams. [COVERAGE.md](COVERAGE.md) lists them, with the errors, how to get each of them, and
the little that is left out. What the SDK does not have answers 501 with the code `not_in_mock`, so that you can tell it from something that is not
there.

Its brokers fill at once at the invented price and at any hour, without slippage, unless the scenario is about that. That an app works here does not
mean a real broker takes its orders: try it with a paper account next.

The names of brokers belong to their owners. They only say whose rules an invented account goes by.

Without a scenario accounts start without orders. Send one with `mock.at('traderspost').broker.send({ … })`, or in the app.
