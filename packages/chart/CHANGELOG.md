# @traderspost/chart

## 0.11.2

### Patch Changes

- 90a6029: A test can have 20 years of one-minute bars. Pages of bars are read side by side, and `PageBars` or `FileBars` keeps them for the next time. While an input is changed, each result shows before the next one runs
- Updated dependencies [90a6029]
    - @traderspost/accounts@0.13.0

## 0.11.1

### Patch Changes

- Updated dependencies [45fcbfa]
    - @traderspost/accounts@0.12.0

## 0.11.0

### Minor Changes

- cb5b363: Indicators of your own: write one with `defineIndicator`, put it on a chart with `addIndicators`, and use the same one in a strategy. `library()` of `vite` gives an app the indicators and strategies that you keep in a folder. `followLink` tells when the address of an open chart changes.

## 0.10.1

### Patch Changes

- 13685f2: The docs and the guide for agents link to `@traderspost/indicators`, a package of its own with the expected move, the VIX term structure and In Play.

## 0.10.0

### Minor Changes

- 83187fa: `@traderspost/runner` is new: it tries a strategy of `@traderspost/engine` on real bars, and gives what it made in the form of Analytics. `@traderspost/react/backtest` has the fields for it, `Results` takes anything that answers as Analytics does, and a chart shows the trades of a test with `overlay.showTested` and goes to a time with `lookAt`

## 0.9.0

### Minor Changes

- Needs `@traderspost/sdk` 0.7.0, whose live stream has messages of a new shape.

### Patch Changes

- Updated dependencies [7790398]
- Updated dependencies [a413b84]
    - @traderspost/accounts@0.11.0

## 0.8.0

### Minor Changes

- 3b8ac04: `@traderspost/react-native` is new: the components of a trading app for iPhone, Android and the Mac, with a menu, sheets, an order form, the live chart in a web view and the sign-in.

    For apps on a phone: `Session` signs in without a page and keeps the tokens where the app says, `takeBack()` of the stream takes it back when the app is opened again, `@traderspost/chart/prices` has the price of a symbol without the chart, and books and charts take a `LiveSource`, so that a chart in a web view can use the stream of the app. Nothing needs `Intl.ListFormat` or `Array.fromAsync` any more, which the JavaScript of a phone lacks. The mock signs in to an app with a scheme of its own, such as `com.example.app://signed-in`. `Signals` takes a `player` that makes its sounds, `@traderspost/chart/prices` has the `SymbolDetails` too, and `ChartToolbar` hands the picture of the chart to the app with `onPicture`. The change of the charted symbol goes by the right close for a price of the night, as the watchlist did, and an iPhone does not draw the arrow of a line as an emoji. The full-screen button is hidden on an iPhone, where it did nothing.

### Patch Changes

- Updated dependencies [3b8ac04]
    - @traderspost/accounts@0.10.0

## 0.7.0

### Minor Changes

- ecceccd: Tools for the chart (`chart.tools`, `ChartToolbar`): over 100 indicators, drawings that stay with their symbol, replay of the past, nine chart types, percent and logarithmic scales, symbols to compare, a picture, full screen, keyboard shortcuts, and marks on the time axis. Several charts side by side (`ChartGrid`, `ChartGridView`). Everything an app remembers can be kept on a server of its own (`setStorage`, `openServerStorage`). One of eight voices can say "Order filled" in place of the sound (`signals.setVoice`, `VOICES`, and a choice in `SignalSettings`). `SettingsButton` has the theme and the sounds in one place. The volume is now one of the indicators, so it can be taken away.

### Patch Changes

- Updated dependencies [ecceccd]
    - @traderspost/accounts@0.9.0

## 0.6.0

### Minor Changes

- 90a1011: A watchlist (`Watchlist`, `WatchlistPanel`), price alerts (`PriceAlerts`, `AlertDialog`, and lines on the chart), news of fills with a sound (`FillWatch`, `Signals`, `SignalToasts`), and a light theme (`Theme`, `ThemeSwitch`, `chart.setLight`). `SymbolPicker` can be on a page more than once.

### Patch Changes

- Updated dependencies [90a1011]
    - @traderspost/accounts@0.8.0

## 0.5.0

### Minor Changes

- ebdf667: Add `SymbolDetails`, and `@traderspost/chart/text` with the words for a symbol.

### Patch Changes

- Updated dependencies [ebdf667]
    - @traderspost/accounts@0.7.0

## 0.4.1

### Patch Changes

- Updated dependencies [6696712]
    - @traderspost/accounts@0.6.0

## 0.4.0

### Minor Changes

- a961efa: Fewer and faster reads. The balance is read together with the positions, and the accounts together with the stream. `patientFetch` keeps what a broker can do, what a symbol is and the options of a symbol for a while. A chart keeps its bars for the person who goes back to a timeframe, and reads none for a page that is hidden. An order that was not filled costs one read of the balance instead of two. `new Portfolio(…, { history: false })` leaves out the orders that are over, and `book.arePricesRefused` says that the plan allows no more live prices.

### Patch Changes

- Updated dependencies [a961efa]
    - @traderspost/accounts@0.5.0

## 0.3.0

### Minor Changes

- 435e22c: `readLink` and `writeLink` keep what is charted in the address of the page.

### Patch Changes

- Updated dependencies [435e22c]
    - @traderspost/accounts@0.4.0

## 0.2.1

### Patch Changes

- Updated dependencies [4b9c520]
    - @traderspost/accounts@0.3.0

## 0.2.0

### Minor Changes

- cfba505: `Portfolio` follows several accounts at once, with totals for each currency, what is held by symbol, and all open orders.
    - The accounts share their subscriptions, and `book.close()` stops following one.
    - `@traderspost/accounts/text` says orders and positions in English. The formats that `@traderspost/chart` exports are the same ones.
    - `Worth` has its `currency`, and `book.openProfit` the open profit of all positions.
    - An account that cannot be read says so in `balance.state` too, instead of `loading` for good.
    - A balance is read with one request less.

    If you make an `Account` yourself, it now needs `equityHasProfit`.

### Patch Changes

- Updated dependencies [cfba505]
    - @traderspost/accounts@0.2.0

## 0.1.0

First version, taken out of the [TradersPost chart demo](https://github.com/TradersPost/traderspost-chart-demo).
