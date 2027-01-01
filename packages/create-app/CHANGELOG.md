# @traderspost/create-app

## 0.2.14

### Patch Changes

- A new app starts with the mock that can play another day.

## 0.2.13

### Patch Changes

- cb5b363: Indicators of your own: write one with `defineIndicator`, put it on a chart with `addIndicators`, and use the same one in a strategy. `library()` of `vite` gives an app the indicators and strategies that you keep in a folder. `followLink` tells when the address of an open chart changes.

## 0.2.12

### Patch Changes

- 90dc11a: The mock's live messages have every field that the real ones have, and the same names. The size of a short position is a negative number, as in the API.

## 0.2.11

### Patch Changes

- 31e6cd4: The example apps have their new names, such as `traderspost-chart-app`
- 5cca97d: An app can be opened to sign in at once: give `SignIn` its `scopes`, and open it with `?iss=` and the address of the API.

## 0.2.10

### Patch Changes

- A new app starts with version 0.6.1 of `@traderspost/mock`.

## 0.2.9

### Patch Changes

- A new app starts with version 0.4.1 of `@traderspost/sign-in`.

## 0.2.8

### Patch Changes

- 13685f2: The docs and the guide for agents link to `@traderspost/indicators`, a package of its own with the expected move, the VIX term structure and In Play.

## 0.2.7

### Patch Changes

- A new app starts with v0.19.0 of the packages.

## 0.2.6

### Patch Changes

- The app it makes uses App Kit v0.18.0, and its guide for agents knows of strategies on live bars.

## 0.2.5

### Patch Changes

- 83187fa: `@traderspost/runner` is new: it tries a strategy of `@traderspost/engine` on real bars, and gives what it made in the form of Analytics. `@traderspost/react/backtest` has the fields for it, `Results` takes anything that answers as Analytics does, and a chart shows the trades of a test with `overlay.showTested` and goes to a time with `lookAt`

## 0.2.4

### Patch Changes

- `@traderspost/sign-in/node` is new, for scripts, bots and desktop apps. `ProgramSignIn` signs a program in through the browser and keeps the sign-in in the keychain of the Mac. `PaperGate` lets a program use your accounts and trade only in those that are paper.
- 7790398: `@traderspost/analytics` is new: how somebody traded, from TradersPost Analytics, with filters, a calendar and every trade. `@traderspost/react/analytics` draws it: `ResultFilters`, `ResultTotals`, `PnlCurve`, `PnlCalendar`, `BreakdownBars`, `HourBars`, `MetricList`, `ResultsTable`, `ResultDialog` and `QualityNote`. `stream.analytics` tells when the results changed. The mock has the results of 200 days, and `addResult` adds one. It now refuses a read without the scope the API asks for.

## 0.2.3

### Patch Changes

- A new app gets the mock with the new sign-in page.

## 0.2.2

### Patch Changes

- A new app starts with the packages of v0.15.0.

## 0.2.1

### Patch Changes

- Start with v0.14.0 of the App Kit, whose mock answers more of the API.

## 0.2.0

### Minor Changes

- ecceccd: Tools for the chart (`chart.tools`, `ChartToolbar`): over 100 indicators, drawings that stay with their symbol, replay of the past, nine chart types, percent and logarithmic scales, symbols to compare, a picture, full screen, keyboard shortcuts, and marks on the time axis. Several charts side by side (`ChartGrid`, `ChartGridView`). Everything an app remembers can be kept on a server of its own (`setStorage`, `openServerStorage`). One of eight voices can say "Order filled" in place of the sound (`signals.setVoice`, `VOICES`, and a choice in `SignalSettings`). `SettingsButton` has the theme and the sounds in one place. The volume is now one of the indicators, so it can be taken away.

## 0.1.0

### Minor Changes

- a5cfc3f: Makes a trading app to build on, with a guide for AI coding agents. `--guide` adds only the guide to an app you have.
