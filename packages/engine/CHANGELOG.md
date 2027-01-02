# @traderspost/engine

## 0.6.0

### Minor Changes

- 90a6029: Tests run about ten times as fast, with the same results to the last digit. `curveOf(result)` has the worth of the account as columns of numbers, without an object for each bar
- 90a6029: A search and a walk forward can run on several cores: give `workers` to `search`, `walkForward` or `Backtest`. What they find is the same
- 90a6029: A test can have 20 years of one-minute bars. Pages of bars are read side by side, and `PageBars` or `FileBars` keeps them for the next time. While an input is changed, each result shows before the next one runs

## 0.5.0

### Minor Changes

- 3279e4b: An exit that is given together with an entry is for that entry, also while another position is still open. Before, it went away with the old position when the new one had the same id, when the exit had no `entry`, or when `close` and `enter` came at once, and the new position had no stop.
    - An exit that got out of what was open stays for an entry that was waiting when it was given. It does not take a part again from what is left.
    - A trailing stop starts anew for the new position.
    - Results of strategies with an id for each entry do not change. Others can, so run them again.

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
