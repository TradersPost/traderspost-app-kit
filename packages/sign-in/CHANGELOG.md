# @traderspost/sign-in

## 0.5.0

### Minor Changes

- 5cca97d: An app can be opened to sign in at once: give `SignIn` its `scopes`, and open it with `?iss=` and the address of the API.

## 0.4.1

### Patch Changes

- 9ac71a3: An app at an address without a path, such as a React Native app in a browser at `http://127.0.0.1:8090`, can sign in. It registered the address with a slash at the end and asked to come back to the one without it, which TradersPost refuses.

## 0.4.0

### Minor Changes

- `@traderspost/sign-in/node` is new, for scripts, bots and desktop apps. `ProgramSignIn` signs a program in through the browser and keeps the sign-in in the keychain of the Mac. `PaperGate` lets a program use your accounts and trade only in those that are paper.
- Needs `@traderspost/sdk` 0.7.0, whose live stream has messages of a new shape.

## 0.3.0

### Minor Changes

- 3b8ac04: `@traderspost/react-native` is new: the components of a trading app for iPhone, Android and the Mac, with a menu, sheets, an order form, the live chart in a web view and the sign-in.

    For apps on a phone: `Session` signs in without a page and keeps the tokens where the app says, `takeBack()` of the stream takes it back when the app is opened again, `@traderspost/chart/prices` has the price of a symbol without the chart, and books and charts take a `LiveSource`, so that a chart in a web view can use the stream of the app. Nothing needs `Intl.ListFormat` or `Array.fromAsync` any more, which the JavaScript of a phone lacks. The mock signs in to an app with a scheme of its own, such as `com.example.app://signed-in`. `Signals` takes a `player` that makes its sounds, `@traderspost/chart/prices` has the `SymbolDetails` too, and `ChartToolbar` hands the picture of the chart to the app with `onPicture`. The change of the charted symbol goes by the right close for a price of the night, as the watchlist did, and an iPhone does not draw the arrow of a line as an emoji. The full-screen button is hidden on an iPhone, where it did nothing.

## 0.2.0

### Minor Changes

- 435e22c: `LOOK_SCOPES` and `tradeScopes(isLive)`, for what to ask the person for.

## 0.1.0

### Minor Changes

- 4b53240: First version, taken out of the two demo apps: sign in to TradersPost from a page in the browser, without a server or a secret. It also registers
  the app again before TradersPost deletes one that was not used for 30 days, works under a path such as that of GitHub Pages, and keeps apps at the
  same address apart.
