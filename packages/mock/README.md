# @traderspost/mock

A pretend TradersPost API that runs on your computer, with invented accounts, prices and orders. Build your app without an account, and test it
without a broker. It works with an app in any language. Part of the [TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

```bash
npx https://github.com/TradersPost/traderspost-app-kit/releases/latest/download/mock.tgz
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

Without `accounts` there is one at each of its brokers: `traderspost`, `coinbase`, `alpaca`, `ts` (TradeStation) and `tradovate`. They differ as
the real ones do: in the types of order they take, and Tradovate shares no market data.

## Another day

The market of the mock can start at a moment in the past, and its time can go faster. An hour of trading is then over in a minute:

```ts
const mock = await startMock({
    market: { from: '2026-03-02T14:30Z', speed: 60 },
})
```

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
| `MOCK_RECORDINGS`         | A JSON file with the recordings                                              |
| `MOCK_URL`                | The address that the app gets, for a proxy that you put in front of the mock |

## What it is not

It has everything that reads, the orders and positions, and the streams. There is one strategy, with a subscription, a signal and a trade, to
read and not to change. What it does not have answers 501 with the code `not_in_mock`, so that you can tell it from something that is not there.
It has one page of everything, and leaves out filters by date, and by the strategy of a signal or a trade.

Its brokers fill at once at the invented price, without slippage, partial fills or
market hours. That an app works here does not mean a real broker takes its orders: try it with a paper account next.

The names of brokers belong to their owners. They only say whose rules an invented account goes by.

Accounts start with positions and without orders. Send one with `mock.at('traderspost').broker.send({ … })`, or in the app.
