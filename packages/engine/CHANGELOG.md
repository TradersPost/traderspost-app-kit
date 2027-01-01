# @traderspost/engine

## 0.4.0

### Minor Changes

- cb5b363: Indicators of your own: write one with `defineIndicator`, put it on a chart with `addIndicators`, and use the same one in a strategy. `library()` of `vite` gives an app the indicators and strategies that you keep in a folder. `followLink` tells when the address of an open chart changes.

## 0.3.0

### Minor Changes

- 895b720: Backtests with smaller bars inside of a bar, rules for the account, several symbols with one account, costs of holding, combined commissions, orders that
  expire and stricter limit fills. `measuresOf` says everything about a result, `search` finds inputs, `walkForward` tries whether they hold, `luckOf` draws the
  trades again and `inspect` finds strategies that know the future. New components show all of it: `PerformanceChart`, `MeasureTables`, `MonthTable`,
  `LuckChart`, `StudyPanel`, `RuleFields` and `OtherSymbols`. The equity of a result has the price of each bar, and a result says how much was invested at most.
  A run is three times as fast.

## 0.2.0

### Minor Changes

- d772563: An exit of a percentage of its entry, `orders.close({ now: true })`, entries in a group, and margin calls with `shortOfMoney: 'margin call'`. An exit of a part keeps that part for itself, and the exits given after it get out of the rest. A strategy sees its `trades`, what is `open` and what is `waiting`. In a group, `then` is now called `onFill`.
- 34091a8: A strategy runs on live bars. `Forward` of the runner fills its orders in a simulation at the live price and sends each fill as a signal to a strategy at TradersPost, or only simulates. With a `FileJournal` it goes on after a restart, and `npx traderspost-run` does all of it on a server. `Run` of the engine follows the price inside a bar with `move`. The mock takes signals and says when a bar closes. A live stream whose sign-in ended is now `lost`, and one of TradersPost's own data whose feed is down is `connecting`, where both looked live.

## 0.1.0

### Minor Changes

- 44d3734: `@traderspost/engine` is new: it runs a strategy on past bars or on new ones, with simulated orders and fills, and says what it made
