# @traderspost/accounts

The accounts of a TradersPost customer, live: positions, orders, profit and balances, whatever the broker. Part of the
[TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

```bash
npm install @traderspost/accounts @traderspost/sdk
```

It is not on npm yet. Until then take the file of each `@traderspost` package from the
[newest release](https://github.com/TradersPost/traderspost-app-kit/releases/latest), whose text has the whole command. The SDK is on npm.

```ts
import { AccountBook, openAccounts } from '@traderspost/accounts'
import { createClient } from '@traderspost/sdk'

const client = createClient({ token })
// The scopes of your sign-in say where the person may trade.
const { stream, accounts } = await openAccounts(client, ['read:trading'])

const book = new AccountBook(client, stream)
book.onChange(() => {
    for (const position of book.positions.values()) {
        console.log(position.symbol, position.quantity, book.profitOf(position))
    }
    console.log('Worth', book.balance.now?.value)
})
book.follow(accounts[0])
```

Call `follow` again to show another account, and `close` when it is not needed anymore.

All accounts at once, each with a book of its own:

```ts
import { Portfolio } from '@traderspost/accounts'

const portfolio = new Portfolio(client, stream, accounts)
portfolio.onChange(() => {
    // Real money and paper are never one sum.
    const live = portfolio.of('live')
    portfolio.totals(live) // One for each currency: value, today, open profit, and whose part is missing.
    portfolio.holdings(live) // By symbol, with what each account has of it.
    portfolio.working(live) // The open orders, the newest first.
})
```

`stream.analytics(() => results.refresh())` tells when the results of [`@traderspost/analytics`](../analytics) changed, and needs the scope `stream:events`.

The token needs the scopes `read:account`, `read:trading`, `stream:market` and `stream:trading`.

## What is in it

| Name                              | What it does                                                                                                                                           |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `openAccounts(client, scopes)`    | Opens the live stream and reads the accounts. A customer without any gets one with market data only                                                    |
| `AccountBook`                     | The positions and orders of one account. `working`, `past`, `exitsOf`, `profitOf`, `priceOf`                                                           |
| `OptionChain`                     | The expirations and strikes of a symbol, with live bids and asks                                                                                       |
| `SymbolBox`, `choiceAt`           | What a search with suggestions and a menu do at each key, for a component of your own                                                                  |
| `Portfolio`                       | Several accounts at once: `of`, `totals`, `holdings`, `working`, and `add` for one more                                                                |
| `book.balance.now`                | What the account is worth, moving with the prices. Null until it is read                                                                               |
| `LiveStream`                      | Bars, quotes and trades over one connection: `bars`, `quotes`, `trades`                                                                                |
| `Capabilities`                    | What a broker takes, and which fields of an order can be changed                                                                                       |
| `History`, `barsOf`               | Candles a page at a time, each read once                                                                                                               |
| `profitAt(position, price)`       | What a position makes at a price                                                                                                                       |
| `messageOf`, `mayHaveBeenSent`, … | What went wrong, in words for a person                                                                                                                 |
| `patientFetch`                    | A `fetch` for the SDK that reads again when the API asks to wait or does not answer, and keeps what hardly ever changes. It never sends anything twice |
| `Notice`                          | A short message for the person: `say(text)`, gone after ten seconds                                                                                    |
| `Watchlist`                       | Symbols to keep an eye on, kept in the browser: `add`, `remove`, `priceOf`, and `changeOf` for the change today, which is null when it is not known    |
| `PriceAlerts`                     | Tells once when a price is reached, with `add(instrument, price, now)`. It looks at live prices in the browser, so only while the app is open          |
| `FillWatch`                       | Tells when an order of an `AccountBook` fills, also one sent elsewhere                                                                                 |
| `Signals`                         | Shows and sounds such news: `tell(alertSignal(reached))` or `tell(fillSignal(order, quantity, account))`. The words are in `/text`                     |
| `changeOf(price, at, days)`       | The change since the close before, from two daily bars. `before` is null when it is not known                                                          |
| `marketNow(assetClass, lastDay)`  | Whether its market is `open`, `pre`, `post` or `closed`                                                                                                |
| `Store`                           | What all of the above that changes is made of: `onChange(listener)` gives how to stop                                                                  |

## In words

`@traderspost/accounts/text` says it in English, and writes numbers as the browser does: `orderText`, `positionText`, `statusOf`, `typeOf`,
`waitsFor`, `priceText`, `profitText`, `amountIn`, `profitIn` (with the currency), `when` and more. The columns of a
table are here too (`positionColumns`, `openOrderColumns`, `pastOrderColumns`), and the facts of an order (`orderFacts`, `orderHistory`). Leave it out when your app has words of its own.

## Finding a symbol

```ts
const symbols = new SymbolSearch(client)
await symbols.find('es', account) // The best first, only of what the account trades. Without text, popular ones.
```

## Keep it on your server

A watchlist, price alerts, the theme, and the indicators and drawings of a chart are remembered in the browser. To have them on every device of a
person, keep them on your server. One call before the page is drawn does it for all parts:

```ts
import { openServerStorage, setStorage } from '@traderspost/accounts'

setStorage(
    await openServerStorage({
        // Everything of the person who is signed in: { 'traderspost-watchlist': [...], ... }
        load: () => fetch('/api/kept').then(answer => answer.json()),
        // One value. `keepalive` lets the last one arrive when the page is closed.
        save: async (key, value) => {
            const answer = await fetch(`/api/kept/${encodeURIComponent(key)}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(value),
                keepalive: true,
            })
            if (!answer.ok) {
                throw new Error(`Not saved: ${answer.status}`)
            }
        },
    }),
)
```

Your server needs one table: the person, the key, and the value as JSON. It has to know by its own session who asks, and never take that from the
request. The rest is done for you: changes close together are one request, one that fails is tried again, and what is left is sent when the page is closed.

- **Other devices:** when your server can tell the page of a change, call `storage.receive(key, value)`, and the page shows it.
- **When the person signs out:** `await storage.close()`, then `setStorage(browserStorage)`, so that the next one does not see it.
- **What your app remembers itself** goes there too, with `readStored(key)`, `writeStored(key, value)` and `onStored(key, listener)`.
- **Another place,** as a database in the browser: write an `AppStorage`, which has `read`, `write` and `onChange`.

What stays in the browser on purpose are the tokens of the sign-in, and answers of the API that are kept to ask less.

## The voices

When an order fills, one of eight voices can say "Order filled" in place of the sound. `SignalSettings` of `@traderspost/react` lets the person choose,
or do it yourself with `VOICES` and `signals.setVoice('heart')`. The clips are part of this package, about 20 KB for each voice, and only the chosen one
is loaded. They were made with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), an open speech model.

## How it keeps up

- **Positions and orders** are read once and then follow the stream. They are read again when the stream was away or skipped a change.
- **Prices** come over the stream, and are those of the last trade. A position in something that did not trade keeps the value its broker gave.
- **Balances** are in no stream. They move with the prices of the open positions, and are read again after an order or a position changed.
- **What hardly ever changes is kept.** `patientFetch` keeps what a broker can do and what a symbol is for 12 hours in the browser, the expirations of
  options for an hour and their strikes for five minutes. Accounts, orders, positions, balances and prices are never kept.
- **A read less for each account.** `new Portfolio(client, stream, accounts, { history: false })` does not read the orders that are over, for an app
  that shows only the open ones.
- **A plan allows only so many subscriptions.** The accounts of a `Portfolio` share one for their orders, and those whose broker streams no quotes
  share theirs. One account that is refused does not stop the others. `book.arePricesRefused` says that the prices of one stand still, for the app
  to tell the person: `PRICES_REFUSED_NOTE` has the words. `book.arePricesDelayed` and `PRICES_DELAYED_NOTE` do so for prices that come late.
- **When a send fails,** `mayHaveBeenSent(error)` says whether the broker can have got it. Do not send it again by yourself then: let the person
  look first.
