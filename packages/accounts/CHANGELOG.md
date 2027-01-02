# @traderspost/accounts

## 0.13.0

### Minor Changes

- 90a6029: A test can have 20 years of one-minute bars. Pages of bars are read side by side, and `PageBars` or `FileBars` keeps them for the next time. While an input is changed, each result shows before the next one runs

## 0.12.0

### Minor Changes

- 45fcbfa: `openAccounts` and `accountsOf` give the accounts first where the person allowed your app to trade. An app that only asks for paper trading no longer opens on a live account.

## 0.11.1

### Patch Changes

- 34091a8: A strategy runs on live bars. `Forward` of the runner fills its orders in a simulation at the live price and sends each fill as a signal to a strategy at TradersPost, or only simulates. With a `FileJournal` it goes on after a restart, and `npx traderspost-run` does all of it on a server. `Run` of the engine follows the price inside a bar with `move`. The mock takes signals and says when a bar closes. A live stream whose sign-in ended is now `lost`, and one of TradersPost's own data whose feed is down is `connecting`, where both looked live.

## 0.11.0

### Minor Changes

- 7790398: `@traderspost/analytics` is new: how somebody traded, from TradersPost Analytics, with filters, a calendar and every trade. `@traderspost/react/analytics` draws it: `ResultFilters`, `ResultTotals`, `PnlCurve`, `PnlCalendar`, `BreakdownBars`, `HourBars`, `MetricList`, `ResultsTable`, `ResultDialog` and `QualityNote`. `stream.analytics` tells when the results changed. The mock has the results of 200 days, and `addResult` adds one. It now refuses a read without the scope the API asks for.
- a413b84: Read the messages of the live stream as `@traderspost/sdk` 0.7.0 has them, where every one has the same shape. An app needs that version of the SDK.

## 0.10.0

### Minor Changes

- 3b8ac04: `@traderspost/react-native` is new: the components of a trading app for iPhone, Android and the Mac, with a menu, sheets, an order form, the live chart in a web view and the sign-in.

    For apps on a phone: `Session` signs in without a page and keeps the tokens where the app says, `takeBack()` of the stream takes it back when the app is opened again, `@traderspost/chart/prices` has the price of a symbol without the chart, and books and charts take a `LiveSource`, so that a chart in a web view can use the stream of the app. Nothing needs `Intl.ListFormat` or `Array.fromAsync` any more, which the JavaScript of a phone lacks. The mock signs in to an app with a scheme of its own, such as `com.example.app://signed-in`. `Signals` takes a `player` that makes its sounds, `@traderspost/chart/prices` has the `SymbolDetails` too, and `ChartToolbar` hands the picture of the chart to the app with `onPicture`. The change of the charted symbol goes by the right close for a price of the night, as the watchlist did, and an iPhone does not draw the arrow of a line as an emoji. The full-screen button is hidden on an iPhone, where it did nothing.

## 0.9.0

### Minor Changes

- ecceccd: Tools for the chart (`chart.tools`, `ChartToolbar`): over 100 indicators, drawings that stay with their symbol, replay of the past, nine chart types, percent and logarithmic scales, symbols to compare, a picture, full screen, keyboard shortcuts, and marks on the time axis. Several charts side by side (`ChartGrid`, `ChartGridView`). Everything an app remembers can be kept on a server of its own (`setStorage`, `openServerStorage`). One of eight voices can say "Order filled" in place of the sound (`signals.setVoice`, `VOICES`, and a choice in `SignalSettings`). `SettingsButton` has the theme and the sounds in one place. The volume is now one of the indicators, so it can be taken away.

## 0.8.0

### Minor Changes

- 90a1011: A watchlist (`Watchlist`, `WatchlistPanel`), price alerts (`PriceAlerts`, `AlertDialog`, and lines on the chart), news of fills with a sound (`FillWatch`, `Signals`, `SignalToasts`), and a light theme (`Theme`, `ThemeSwitch`, `chart.setLight`). `SymbolPicker` can be on a page more than once.

## 0.7.0

### Minor Changes

- ebdf667: Add `OptionChain`, `SymbolBox` and `choiceAt`: the option chain, the symbol search and a menu without any framework. `@traderspost/accounts/text` has the columns of the tables and the facts of an order.

## 0.6.1

### Patch Changes

- 0b6d960: One-tap Reverse and Flatten work with a stop loss and a take profit at brokers that cancel one together with the other, as Alpaca does: the second cancel is refused there, and that counted as an order that still works. Copying does not call it a problem either. An order that is over is not shown as working again when a read is older than what the stream told.

    After a read that failed, an empty book is no longer taken for a closed position. One-tap Reverse opens nothing then, Flatten and `getOut` do not say that you are out, and nothing new is opened until the position is known (`reading`).

## 0.6.0

### Minor Changes

- 6696712: The value of an account is right where the broker gives the price of a position some minutes late: only live prices move it. `book.arePricesDelayed` and `PRICES_DELAYED_NOTE` say that a live price is late. A read in between no longer takes away the last read of the balance after a trade. A one-tap order for crypto is done as soon as the position shows it, also where the broker keeps its fee in coins.

## 0.5.0

### Minor Changes

- a961efa: Fewer and faster reads. The balance is read together with the positions, and the accounts together with the stream. `patientFetch` keeps what a broker can do, what a symbol is and the options of a symbol for a while. A chart keeps its bars for the person who goes back to a timeframe, and reads none for a page that is hidden. An order that was not filled costs one read of the balance instead of two. `new Portfolio(…, { history: false })` leaves out the orders that are over, and `book.arePricesRefused` says that the plan allows no more live prices.

## 0.4.0

### Minor Changes

- 435e22c: `patientFetch` reads again when the API asks to wait, and `Notice` is a short message for the person. The text has `amountIn`, `profitIn`, `signedPercent` and `listOf`.

## 0.3.0

### Minor Changes

- 4b9c520: `Portfolio` has `add` for one more account, so an app reads only the accounts it shows. An exit that is changed keeps its entry where the broker gives it a new ID. `AccountBook` reads again when an exit seems to outlive its position, as not every broker tells of each.

## 0.2.1

### Patch Changes

- 026f15a: New: `SymbolSearch` finds what an account can trade or chart, and `optionOf` reads the symbol of an option. `CLASS_NAMES` is in `text`.

## 0.2.0

### Minor Changes

- cfba505: `Portfolio` follows several accounts at once, with totals for each currency, what is held by symbol, and all open orders.
    - The accounts share their subscriptions, and `book.close()` stops following one.
    - `@traderspost/accounts/text` says orders and positions in English. The formats that `@traderspost/chart` exports are the same ones.
    - `Worth` has its `currency`, and `book.openProfit` the open profit of all positions.
    - An account that cannot be read says so in `balance.state` too, instead of `loading` for good.
    - A balance is read with one request less.

    If you make an `Account` yourself, it now needs `equityHasProfit`.

## 0.1.0

First version, taken out of the [TradersPost chart demo](https://github.com/TradersPost/traderspost-chart-demo).
