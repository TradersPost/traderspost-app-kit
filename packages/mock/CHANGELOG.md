# @traderspost/mock

## 0.3.0

### Minor Changes

- b9383de: Answer more of the API, and as it does: one order, position, ticker, broker or account by its id instead of the list, a 201 for a streaming session and a new order, and the account, connections, strategies, subscriptions, signals and trades to read. What the mock does not have is a 501 with the code `not_in_mock`, and no longer an order.

## 0.2.3

### Patch Changes

- 4e94a46: The capabilities of the invented brokers say which of them sell coins that are not held: only the paper one of TradersPost.

## 0.2.2

### Patch Changes

- 026f15a: Canceling all orders goes by the symbols and asset classes that were asked for, and closing what is not held answers `position_not_found`.

## 0.2.1

### Patch Changes

- 4b53240: The sign-in of the mock also goes back to an app at `localhost`, as TradersPost does.

## 0.2.0

### Minor Changes

- cfba505: An account can have a `name`, and a position can be opened at the price of some `daysAgo`.

## 0.1.0

First version, taken out of the [TradersPost chart demo](https://github.com/TradersPost/traderspost-chart-demo).
