# @traderspost/mock

## 0.4.1

### Patch Changes

- 3a0568e: Answer a program on the Java SDK, which got a 401 on every call: Java offers HTTP/2 with an `Upgrade` header, and the mock took that for a stream. Needs Node 24.9 or newer; on an older 24, Java still gets the 401.
- d5ed416: The sign-in page of the mock looks like part of an app: dark, with what the app asks for in plain words, and two buttons.

## 0.4.0

### Minor Changes

- 3b8ac04: `@traderspost/react-native` is new: the components of a trading app for iPhone, Android and the Mac, with a menu, sheets, an order form, the live chart in a web view and the sign-in.

    For apps on a phone: `Session` signs in without a page and keeps the tokens where the app says, `takeBack()` of the stream takes it back when the app is opened again, `@traderspost/chart/prices` has the price of a symbol without the chart, and books and charts take a `LiveSource`, so that a chart in a web view can use the stream of the app. Nothing needs `Intl.ListFormat` or `Array.fromAsync` any more, which the JavaScript of a phone lacks. The mock signs in to an app with a scheme of its own, such as `com.example.app://signed-in`. `Signals` takes a `player` that makes its sounds, `@traderspost/chart/prices` has the `SymbolDetails` too, and `ChartToolbar` hands the picture of the chart to the app with `onPicture`. The change of the charted symbol goes by the right close for a price of the night, as the watchlist did, and an iPhone does not draw the arrow of a line as an emoji. The full-screen button is hidden on an iPhone, where it did nothing.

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
