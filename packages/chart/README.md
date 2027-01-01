# @traderspost/chart

A live trading chart with the positions, orders and fills of the account on it. The market data is that of the person's broker, or that of
TradersPost when the broker shares none. Part of the [TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit), drawn by
[Vela](https://velacharts.dev).

```bash
npm install @traderspost/chart @traderspost/accounts @traderspost/sdk @luxalgo/vela
```

It is not on npm yet. Until then take the file of each `@traderspost` package from the
[newest release](https://github.com/TradersPost/traderspost-app-kit/releases/latest), whose text has the whole command. The SDK is on npm.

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

## Indicators, drawings and replay

`chart.tools` has what a person can do with the chart besides trading. With React, `ChartToolbar` of `@traderspost/react/chart` draws all of it.

```ts
const { tools } = chart
tools.add('rsi') // `await tools.choices()` lists over 100 of them.
tools.setStyle('heikinashi') // CHART_STYLES
tools.setScale('log') // CHART_SCALES
tools.compare({ symbol: 'QQQ', assetClass: 'us_equity' })
tools.draw('trendline')
tools.savePicture()
tools.replay.pick() // The next click on the chart says where it starts.
```

- **It is remembered.** The indicators, looks and compared symbols are kept under the `key` of the chart, and the drawings with their symbol. That is in
  the browser, or [on your server](https://github.com/TradersPost/traderspost-app-kit/blob/main/packages/accounts/README.md#keep-it-on-your-server).
  Give two charts of one page two keys. `key: null` remembers nothing.
- **While it replays,** the trades are not on the chart, and nothing can be traded on it. `chart.quote` stays the price of now.
- **Marks on the time axis,** as earnings and dividends: give `marksOf: async ticker => [...]`, from a source of your own. TradersPost has no such data yet.
- `tools.vela` is Vela's own chart, for anything that is not here.

### More indicators

[`@traderspost/indicators`](https://github.com/TradersPost/traderspost-indicators) adds three to the list: the expected move from the VIX or the VXN, the VIX term
structure, and In Play. It is a package of its own, and its README says
[how to add it to an app](https://github.com/TradersPost/traderspost-indicators#in-a-traderspost-app). The first two need the daily closes of Cboe, which the server of your app
passes on to the page.

### Your own

One of `defineIndicator` of [`@traderspost/engine`](../engine) is in the list of every chart after `addIndicators`, with its settings. Call it before the
charts are made, so that one that was on a chart comes back with it. The name on the left stays, also when its title changes:

```ts
import { addIndicators } from '@traderspost/chart'
import pullback from './indicators/pullback.ts'

addIndicators({ pullback })
```

### Pine scripts

The kit has no engine for them. The one of LuxAlgo, `@luxalgo/vela-pinets`, is under the AGPL: **an app that uses it has to offer its own source code
under that license.** If that is fine for you, install it and hand it over, and `IndicatorDialog` takes scripts:

```ts
const chart = new TradingChart({
    ...options,
    engines: { pine: () => new PineEngine() },
})
```

## Several charts

```ts
const grid = new ChartGrid({
    first: chart,
    // One more, of the same account. Do with it what you did with the first, as `overlay.connect`.
    make: chosen => new TradingChart({ client, stream, book, ...chosen }),
})
grid.setLayout('2h') // GRID_LAYOUTS
grid.choose({ ticker }) // In the active one. Another account is that of all.
```

The charts move together unless `grid.setLinked(false)`. `grid.active` is the one that was clicked last: trade the symbol of that one.

## In the address of the page

`readLink({ accounts, symbols })` gives what to chart from the address, or from the last visit, and `writeLink(chosen)` puts it there. A chart can then
be linked, bookmarked and reloaded. `followLink(options, onChange)` tells when the address of the open page changes, as somebody goes back.

## What is in it

| Name                                             | What it is                                                                                                                     |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `chart.market`                                   | What is charted, and whose market data it is: `feed`, and `reason` when it is not that of the broker                           |
| `chart.quote`                                    | The price now and its change today, as `text` for a header                                                                     |
| `chart.status`                                   | Whether it is live, or the `problem` to show in its place. `statusText()` says it in words                                     |
| `chart.choose()`, `retry()`                      | Charts something else, or starts over after a problem                                                                          |
| `chart.tools`                                    | Indicators, drawings, looks, compared symbols and `replay`                                                                     |
| `ChartGrid`                                      | Several charts side by side                                                                                                    |
| `chart.overlay.showTested(trades)`               | Shows the trades of a test of `@traderspost/runner` in place of those of the account, and with null those of the account again |
| `chart.lookAt({ from, to })`                     | Goes to a time of the past, and reads the bars up to there                                                                     |
| `chart.overlay.toggle(isOn)`                     | Shows or hides the trades                                                                                                      |
| `SymbolDetails`                                  | A symbol for a dialog: its price now, and the range of its day and year                                                        |
| `look`                                           | The colors of the trades, and how prices and sizes are written: `{ ...DEFAULT_LOOK, colors: { … } }`                           |
| `theme`                                          | The theme of the chart itself, as Vela's `createTheme` makes it                                                                |
| `chart.setLight(isLight)`                        | The colors of the kit for a light page or a dark one. `setColors(theme, look)` takes your own                                  |
| `chart.overlay.connect({ alerts, onAlertExit })` | Draws the price alerts of `accounts`, each with an × to remove it. Call `chart.overlay.draw()` when they change                |

`chart.status`, `chart.quote`, `chart.market` and the book each have `onChange(listener)`. Two charts can be on one page. When they show different
accounts, give each a book of its own.

`@traderspost/chart/text` says it in English: `symbolFacts`, `spreadFacts` and `marketText`.

## Keep the Vela mark

Vela puts a small mark on the chart, and its license asks for it to stay visible. When you publish an app, include its notice too: see
[NOTICE](NOTICE).
