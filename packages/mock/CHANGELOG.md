# @traderspost/mock

## 0.9.0

### Minor Changes

- 45fcbfa: With `prompt=none` the sign-in of the mock goes back to your app at once, and does not ask "Allow" first. Opened with `?iss=` and the address of the mock, an app starts the sign-in at once. `@traderspost/sign-in` does not send `prompt=none`, so there you still click "Allow".

## 0.8.0

### Minor Changes

- f671f76: The mock has every call of the API and every message of the streams, with pages, filters, permissions, previews and errors as the API has them. A signal becomes a trade and an order, and a closed position ends in Analytics. `COVERAGE.md` lists all of it.

    Scenarios say what it is like: a person without a broker, a closed market, a crash, a broker or an API that is away, an expired sign-in, and many more. Choose one with `startMock({ scenario })`, `MOCK_SCENARIO` or `--scenario`, and another one while it runs with `mock.play()` or `PUT /mock/scenario`. `SCENARIOS` and `GET /mock/scenarios` list them.

    There are five more brokers, more symbols, options, and accounts of every kind.

    Some errors have other codes than before, as they are now those of the API: `invalid_token` in place of `unauthorized`, `invalid_symbol` in place of `unknown_symbol`, `order_refused` for an order that the broker cannot take, and `order_not_modifiable` with a 409 in place of `order_not_open`.

    Prices of everything move at any hour, now those of stocks too. The days before the mock started have their real hours. `market: { hours: 'real' }`, `MOCK_HOURS=real` or the scenario `market-hours` give each market its real hours and holidays.

## 0.7.0

### Minor Changes

- 8f121ad: The market of the mock can start in the past, go faster, and play back prices that were real once. `MOCK_FROM`, `MOCK_SPEED`, `MOCK_RECORDINGS` and `MOCK_URL` do this from outside of an app.

## 0.6.2

### Patch Changes

- 90dc11a: The mock's live messages have every field that the real ones have, and the same names. The size of a short position is a negative number, as in the API.

## 0.6.1

### Patch Changes

- 61f969c: A stream subscription that names no accounts is for all of them, as at TradersPost. Until now it got no orders and positions.

## 0.6.0

### Minor Changes

- 34091a8: A strategy runs on live bars. `Forward` of the runner fills its orders in a simulation at the live price and sends each fill as a signal to a strategy at TradersPost, or only simulates. With a `FileJournal` it goes on after a restart, and `npx traderspost-run` does all of it on a server. `Run` of the engine follows the price inside a bar with `move`. The mock takes signals and says when a bar closes. A live stream whose sign-in ended is now `lost`, and one of TradersPost's own data whose feed is down is `connecting`, where both looked live.

## 0.5.0

### Minor Changes

- 7790398: `@traderspost/analytics` is new: how somebody traded, from TradersPost Analytics, with filters, a calendar and every trade. `@traderspost/react/analytics` draws it: `ResultFilters`, `ResultTotals`, `PnlCurve`, `PnlCalendar`, `BreakdownBars`, `HourBars`, `MetricList`, `ResultsTable`, `ResultDialog` and `QualityNote`. `stream.analytics` tells when the results changed. The mock has the results of 200 days, and `addResult` adds one. It now refuses a read without the scope the API asks for.
- a413b84: Read the messages of the live stream as `@traderspost/sdk` 0.7.0 has them, where every one has the same shape. An app needs that version of the SDK.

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
