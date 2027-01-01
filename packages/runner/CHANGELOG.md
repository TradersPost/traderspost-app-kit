# @traderspost/runner

## 0.3.3

### Patch Changes

- Updated dependencies [3279e4b]
    - @traderspost/engine@0.5.0

## 0.3.2

### Patch Changes

- Updated dependencies [45fcbfa]
    - @traderspost/accounts@0.12.0
    - @traderspost/analytics@0.2.2

## 0.3.1

### Patch Changes

- Updated dependencies [cb5b363]
    - @traderspost/engine@0.4.0

## 0.3.0

### Minor Changes

- 895b720: Backtests with smaller bars inside of a bar, rules for the account, several symbols with one account, costs of holding, combined commissions, orders that
  expire and stricter limit fills. `measuresOf` says everything about a result, `search` finds inputs, `walkForward` tries whether they hold, `luckOf` draws the
  trades again and `inspect` finds strategies that know the future. New components show all of it: `PerformanceChart`, `MeasureTables`, `MonthTable`,
  `LuckChart`, `StudyPanel`, `RuleFields` and `OtherSymbols`. The equity of a result has the price of each bar, and a result says how much was invested at most.
  A run is three times as fast.

### Patch Changes

- Updated dependencies [895b720]
    - @traderspost/engine@0.3.0
    - @traderspost/analytics@0.2.1

## 0.2.0

### Minor Changes

- 34091a8: A strategy runs on live bars. `Forward` of the runner fills its orders in a simulation at the live price and sends each fill as a signal to a strategy at TradersPost, or only simulates. With a `FileJournal` it goes on after a restart, and `npx traderspost-run` does all of it on a server. `Run` of the engine follows the price inside a bar with `move`. The mock takes signals and says when a bar closes. A live stream whose sign-in ended is now `lost`, and one of TradersPost's own data whose feed is down is `connecting`, where both looked live.

### Patch Changes

- Updated dependencies [d772563]
- Updated dependencies [34091a8]
    - @traderspost/engine@0.2.0
    - @traderspost/accounts@0.11.1

## 0.1.0

### Minor Changes

- 83187fa: `@traderspost/runner` is new: it tries a strategy of `@traderspost/engine` on real bars, and gives what it made in the form of Analytics. `@traderspost/react/backtest` has the fields for it, `Results` takes anything that answers as Analytics does, and a chart shows the trades of a test with `overlay.showTested` and goes to a time with `lookAt`

### Patch Changes

- Updated dependencies [83187fa]
- Updated dependencies [44d3734]
    - @traderspost/analytics@0.2.0
    - @traderspost/engine@0.1.0
