# @traderspost/react

## 0.11.2

### Patch Changes

- 90a6029: A test can have 20 years of one-minute bars. Pages of bars are read side by side, and `PageBars` or `FileBars` keeps them for the next time. While an input is changed, each result shows before the next one runs
- In `HourBars` the names of the hours no longer overlap when the part is narrow in a wide window
- Updated dependencies [90a6029]
- Updated dependencies [90a6029]
- Updated dependencies [90a6029]
- Updated dependencies [90a6029]
- Updated dependencies [90a6029]
    - @traderspost/engine@0.6.0
    - @traderspost/runner@0.4.0
    - @traderspost/accounts@0.13.0
    - @traderspost/chart@0.11.2
    - @traderspost/analytics@0.2.4
    - @traderspost/orders@0.7.2

## 0.11.1

### Patch Changes

- 24a8ae3: The button to sign in is as large on a phone as it was, and a box that is not ticked can be seen
- A message of `SignalToasts` no longer covers a menu or a dialog that is opened after it, and is at the top on a phone
- A button that waits for an account to be chosen no longer looks turned off

## 0.11.0

### Minor Changes

- ae5e386: Built on the general components of `@traderspost/ui`, which are those of shadcn/ui. They come with this package, and its `styles.css` has the looks of both. Names and props of
  the components are the same, but for these:
    - **The theme moved:** import `@traderspost/ui/theme.css` in place of `@traderspost/react/theme.css`. Add `@traderspost/ui` to your app when your install does not give it to you
    - **The colors have the names of shadcn/ui:** `--primary` and `--link` for `--tp-button` and `--tp-accent`, `--background` for `--tp-page`, `--card` for `--tp-raised`, `--up` for `--tp-up`.
      The README of `@traderspost/ui` has all. You can still read the old names, but to change a color set the new one. `--tp-behind` is gone: set `--surface` on a box with a color
    - **The theme has no look for plain buttons, fields, links and headings any more:** use the components. The size of 14px is on `<body>`, and no longer on `<html>`, so that `1rem` is what the browser has
    - **`Dialog` is no `<dialog>`:** look for `[role=dialog]`. The page behind it is hidden from a screen reader, and so from `getByRole` of a test without `includeHidden`. It takes the props of a `<div>`, and its title is a `DialogTitle` of `@traderspost/ui/dialog`
    - **`Check` is no `<input>`:** it has the role `checkbox` and `aria-checked`. Its `onChange` gets `{ target: { checked } }`, as before
    - **The `className` of `SelectField`** is that of what is around it
    - **Classes that are gone:** `tp-dialog`, `tp-wide`, `tp-select`, `tp-check`, `tp-actions`, `tp-link`, `tp-main`, `tp-danger`, `tp-hint`, `tp-side`, `tp-mode` and those in the account menu and the review
    - `Theme` also sets the class `dark` on `<html>`, for components of shadcn/ui that an app adds itself

### Patch Changes

- f53012f: The number of trades fits in a day of a narrow `PnlCalendar`
- 2bd470e: A chart that replays a day of the past says "Replay", and not whether the market is open now
- 72cc705: The button that turns on one-tap trading keeps its words in one line in a narrow place
- Updated dependencies [f53012f]
- Updated dependencies [42787fb]
    - @traderspost/analytics@0.2.3
    - @traderspost/ui@0.1.0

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
