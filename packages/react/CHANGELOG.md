# @traderspost/react

## 0.10.3

### Patch Changes

- dd554da: The list of the symbol box stays inside of the page on a phone. It made the page scroll sideways.
- Updated dependencies [3279e4b]
    - @traderspost/engine@0.5.0
    - @traderspost/runner@0.3.3

## 0.10.2

### Patch Changes

- 45fcbfa: The list of accounts opens to the side that has room. It was cut off when its button was at the left of a wide page.
- Updated dependencies [45fcbfa]
    - @traderspost/accounts@0.12.0
    - @traderspost/analytics@0.2.2
    - @traderspost/chart@0.11.1
    - @traderspost/orders@0.7.1
    - @traderspost/runner@0.3.2

## 0.10.1

### Patch Changes

- Updated dependencies [cb5b363]
    - @traderspost/engine@0.4.0
    - @traderspost/chart@0.11.0
    - @traderspost/runner@0.3.1

## 0.10.0

### Minor Changes

- 895b720: Backtests with smaller bars inside of a bar, rules for the account, several symbols with one account, costs of holding, combined commissions, orders that
  expire and stricter limit fills. `measuresOf` says everything about a result, `search` finds inputs, `walkForward` tries whether they hold, `luckOf` draws the
  trades again and `inspect` finds strategies that know the future. New components show all of it: `PerformanceChart`, `MeasureTables`, `MonthTable`,
  `LuckChart`, `StudyPanel`, `RuleFields` and `OtherSymbols`. The equity of a result has the price of each bar, and a result says how much was invested at most.
  A run is three times as fast.

### Patch Changes

- Updated dependencies [895b720]
    - @traderspost/engine@0.3.0
    - @traderspost/runner@0.3.0
    - @traderspost/analytics@0.2.1

## 0.9.1

### Patch Changes

- Updated dependencies [d772563]
- Updated dependencies [34091a8]
    - @traderspost/engine@0.2.0
    - @traderspost/runner@0.2.0
    - @traderspost/accounts@0.11.1

## 0.9.0

### Minor Changes

- 83187fa: `@traderspost/runner` is new: it tries a strategy of `@traderspost/engine` on real bars, and gives what it made in the form of Analytics. `@traderspost/react/backtest` has the fields for it, `Results` takes anything that answers as Analytics does, and a chart shows the trades of a test with `overlay.showTested` and goes to a time with `lookAt`

### Patch Changes

- Updated dependencies [83187fa]
- Updated dependencies [44d3734]
    - @traderspost/runner@0.1.0
    - @traderspost/chart@0.10.0
    - @traderspost/analytics@0.2.0
    - @traderspost/engine@0.1.0

## 0.8.0

### Minor Changes

- 7790398: `@traderspost/analytics` is new: how somebody traded, from TradersPost Analytics, with filters, a calendar and every trade. `@traderspost/react/analytics` draws it: `ResultFilters`, `ResultTotals`, `PnlCurve`, `PnlCalendar`, `BreakdownBars`, `HourBars`, `MetricList`, `ResultsTable`, `ResultDialog` and `QualityNote`. `stream.analytics` tells when the results changed. The mock has the results of 200 days, and `addResult` adds one. It now refuses a read without the scope the API asks for.
- Needs `@traderspost/sdk` 0.7.0, whose live stream has messages of a new shape.

### Patch Changes

- Updated dependencies [7790398]
- Updated dependencies
- Updated dependencies [a413b84]
    - @traderspost/analytics@0.1.0
    - @traderspost/accounts@0.11.0
    - @traderspost/chart@0.9.0
    - @traderspost/orders@0.7.0

## 0.7.0

### Minor Changes

- 3b8ac04: `@traderspost/react-native` is new: the components of a trading app for iPhone, Android and the Mac, with a menu, sheets, an order form, the live chart in a web view and the sign-in.

    For apps on a phone: `Session` signs in without a page and keeps the tokens where the app says, `takeBack()` of the stream takes it back when the app is opened again, `@traderspost/chart/prices` has the price of a symbol without the chart, and books and charts take a `LiveSource`, so that a chart in a web view can use the stream of the app. Nothing needs `Intl.ListFormat` or `Array.fromAsync` any more, which the JavaScript of a phone lacks. The mock signs in to an app with a scheme of its own, such as `com.example.app://signed-in`. `Signals` takes a `player` that makes its sounds, `@traderspost/chart/prices` has the `SymbolDetails` too, and `ChartToolbar` hands the picture of the chart to the app with `onPicture`. The change of the charted symbol goes by the right close for a price of the night, as the watchlist did, and an iPhone does not draw the arrow of a line as an emoji. The full-screen button is hidden on an iPhone, where it did nothing.

### Patch Changes

- Updated dependencies [3b8ac04]
    - @traderspost/accounts@0.10.0
    - @traderspost/chart@0.8.0
    - @traderspost/orders@0.6.3

## 0.6.0

### Minor Changes

- ecceccd: Tools for the chart (`chart.tools`, `ChartToolbar`): over 100 indicators, drawings that stay with their symbol, replay of the past, nine chart types, percent and logarithmic scales, symbols to compare, a picture, full screen, keyboard shortcuts, and marks on the time axis. Several charts side by side (`ChartGrid`, `ChartGridView`). Everything an app remembers can be kept on a server of its own (`setStorage`, `openServerStorage`). One of eight voices can say "Order filled" in place of the sound (`signals.setVoice`, `VOICES`, and a choice in `SignalSettings`). `SettingsButton` has the theme and the sounds in one place. The volume is now one of the indicators, so it can be taken away.

### Patch Changes

- Updated dependencies [ecceccd]
    - @traderspost/accounts@0.9.0
    - @traderspost/chart@0.7.0
    - @traderspost/orders@0.6.2

## 0.5.0

### Minor Changes

- 90a1011: A watchlist (`Watchlist`, `WatchlistPanel`), price alerts (`PriceAlerts`, `AlertDialog`, and lines on the chart), news of fills with a sound (`FillWatch`, `Signals`, `SignalToasts`), and a light theme (`Theme`, `ThemeSwitch`, `chart.setLight`). `SymbolPicker` can be on a page more than once.

### Patch Changes

- a14d6e0: The README links to a list of all components, with pictures and code.
- Updated dependencies [90a1011]
    - @traderspost/accounts@0.8.0
    - @traderspost/chart@0.6.0
    - @traderspost/orders@0.6.1

## 0.4.0

### Minor Changes

- ebdf667: Add the components of a trading app: `OrderForm`, `OrderDialog`, `OrderEditor`, `FlattenDialog`, `TapButtons`, `TapSwitch`, `ActionMenu`, `ChainDialog`, `SymbolDialog`, `PositionsTable`, `OpenOrdersTable`, `PastOrdersTable`, `Table`, `BalanceStrip`, `PositionCard`, `AccountName`, buttons and fields. The styles are now in the CSS layer `components`, so the rules of an app always win over them.

### Patch Changes

- Updated dependencies [ebdf667]
- Updated dependencies [ebdf667]
- Updated dependencies [ebdf667]
    - @traderspost/accounts@0.7.0
    - @traderspost/orders@0.6.0
    - @traderspost/chart@0.5.0

## 0.3.3

### Patch Changes

- Updated dependencies [4e94a46]
    - @traderspost/orders@0.5.0

## 0.3.2

### Patch Changes

- Updated dependencies [6696712]
    - @traderspost/accounts@0.6.0
    - @traderspost/orders@0.4.2
    - @traderspost/chart@0.4.1

## 0.3.1

### Patch Changes

- Updated dependencies [a961efa]
    - @traderspost/accounts@0.5.0
    - @traderspost/chart@0.4.0
    - @traderspost/orders@0.4.1

## 0.3.0

### Minor Changes

- 435e22c: The parts around an app: `startApp`, `SignInPage`, `TopBar`, `WaitingPage`, `Dialog`, `Totals` and more, with `theme.css` for the colors. `ReviewDialog` is in `@traderspost/react/orders`, and `ChartStage` in `@traderspost/react/chart`. It now needs `react-dom` and the SDK beside it.

### Patch Changes

- Updated dependencies [435e22c]
- Updated dependencies [435e22c]
- Updated dependencies [435e22c]
    - @traderspost/accounts@0.4.0
    - @traderspost/orders@0.4.0
    - @traderspost/chart@0.3.0

## 0.2.0

### Minor Changes

- 4b9c520: `AccountMenu` takes `chosen={null}` and a `name`, for a button that adds an account. Several menus can be on one page.

### Patch Changes

- Updated dependencies [4b9c520]
    - @traderspost/accounts@0.3.0

## 0.1.0

### Minor Changes

- 026f15a: First version, taken out of the demo apps: `useStore`, the menu of accounts, the symbol search, broker logos, and a place for a number on its way.

### Patch Changes

- Updated dependencies [026f15a]
    - @traderspost/accounts@0.2.1
