# @traderspost/chart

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
