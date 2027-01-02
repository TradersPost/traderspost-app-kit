# @traderspost/analytics

## 0.2.4

### Patch Changes

- Updated dependencies [90a6029]
    - @traderspost/accounts@0.13.0

## 0.2.3

### Patch Changes

- f53012f: The calendar of `Results` starts with the month before while the month of today has no trades yet

## 0.2.2

### Patch Changes

- Updated dependencies [45fcbfa]
    - @traderspost/accounts@0.12.0

## 0.2.1

### Patch Changes

- 895b720: Backtests with smaller bars inside of a bar, rules for the account, several symbols with one account, costs of holding, combined commissions, orders that
  expire and stricter limit fills. `measuresOf` says everything about a result, `search` finds inputs, `walkForward` tries whether they hold, `luckOf` draws the
  trades again and `inspect` finds strategies that know the future. New components show all of it: `PerformanceChart`, `MeasureTables`, `MonthTable`,
  `LuckChart`, `StudyPanel`, `RuleFields` and `OtherSymbols`. The equity of a result has the price of each bar, and a result says how much was invested at most.
  A run is three times as fast.

## 0.2.0

### Minor Changes

- 83187fa: `@traderspost/runner` is new: it tries a strategy of `@traderspost/engine` on real bars, and gives what it made in the form of Analytics. `@traderspost/react/backtest` has the fields for it, `Results` takes anything that answers as Analytics does, and a chart shows the trades of a test with `overlay.showTested` and goes to a time with `lookAt`

## 0.1.0

### Minor Changes

- 7790398: `@traderspost/analytics` is new: how somebody traded, from TradersPost Analytics, with filters, a calendar and every trade. `@traderspost/react/analytics` draws it: `ResultFilters`, `ResultTotals`, `PnlCurve`, `PnlCalendar`, `BreakdownBars`, `HourBars`, `MetricList`, `ResultsTable`, `ResultDialog` and `QualityNote`. `stream.analytics` tells when the results changed. The mock has the results of 200 days, and `addResult` adds one. It now refuses a read without the scope the API asks for.

### Patch Changes

- Updated dependencies [7790398]
- Updated dependencies [a413b84]
    - @traderspost/accounts@0.11.0
