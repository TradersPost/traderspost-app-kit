# @traderspost/chart

A live trading chart with the positions, orders and fills of the account on it. The market data is that of the person's broker, or that of
TradersPost when the broker shares none. Part of the [TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit), drawn by
[Vela](https://velacharts.dev).

```bash
npm install @traderspost/chart @traderspost/accounts @traderspost/sdk @luxalgo/vela
```

```ts
import { AccountBook, openAccounts } from '@traderspost/accounts'
import { TradingChart } from '@traderspost/chart'

const { stream, accounts } = await openAccounts(client, scopes)
const book = new AccountBook(client, stream)
const chart = new TradingChart({
    client,
    stream,
    book,
    account: accounts[0],
    ticker: { symbol: 'BTC-USD', assetClass: 'crypto', about: 'Bitcoin' },
})

// The element needs a height. `unmount()` takes the chart out again.
const unmount = chart.mount(element)

chart.choose({ timeframe: '60' })
```

## Let people trade on it

By itself the chart only shows trades. Say what your app does with them and it offers that:

```ts
chart.overlay.connect({
    // The × of an order or a position.
    onExit: what => askToExit(what),
    // An order can be dragged to another price.
    canEdit: (order, field) =>
        capabilities.editable(book.account, order).includes(field),
    onEdit: (order, change) =>
        change && askToChange(order, change, () => chart.overlay.putBack()),
})
```

**The chart sends nothing to a broker.** It tells your app what the person did. Show them a preview, and send it once they agree: each call of the
SDK that changes something has a `preview…` one. Call `putBack()` when they do not, and the line returns to where the order is.

`TradeActions` has the rest: a + at the prices that starts an order, a menu for a position, and the lines of an order that is being written.

## In the address of the page

`readLink({ accounts, symbols })` gives what to chart from the address, or from the last visit, and `writeLink(chosen)` puts it there. A chart can then
be linked, bookmarked and reloaded.

## What is in it

| Name                                             | What it is                                                                                                      |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `chart.market`                                   | What is charted, and whose market data it is: `feed`, and `reason` when it is not that of the broker            |
| `chart.quote`                                    | The price now and its change today, as `text` for a header                                                      |
| `chart.status`                                   | Whether it is live, or the `problem` to show in its place. `statusText()` says it in words                      |
| `chart.choose()`, `retry()`                      | Charts something else, or starts over after a problem                                                           |
| `chart.overlay.toggle(isOn)`                     | Shows or hides the trades                                                                                       |
| `SymbolDetails`                                  | A symbol for a dialog: its price now, and the range of its day and year                                         |
| `look`                                           | The colors of the trades, and how prices and sizes are written: `{ ...DEFAULT_LOOK, colors: { … } }`            |
| `theme`                                          | The theme of the chart itself, as Vela's `createTheme` makes it                                                 |
| `chart.setLight(isLight)`                        | The colors of the kit for a light page or a dark one. `setColors(theme, look)` takes your own                   |
| `chart.overlay.connect({ alerts, onAlertExit })` | Draws the price alerts of `accounts`, each with an × to remove it. Call `chart.overlay.draw()` when they change |

`chart.status`, `chart.quote`, `chart.market` and the book each have `onChange(listener)`. Two charts can be on one page. When they show different
accounts, give each a book of its own.

`@traderspost/chart/text` says it in English: `symbolFacts`, `spreadFacts` and `marketText`.

## Keep the Vela mark

Vela puts a small mark on the chart, and its license asks for it to stay visible. When you publish an app, include its notice too: see
[NOTICE](NOTICE).
