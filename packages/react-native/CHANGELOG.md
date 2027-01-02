# @traderspost/react-native

## 0.2.7

### Patch Changes

- Updated dependencies [90a6029]
    - @traderspost/accounts@0.13.0
    - @traderspost/react@0.11.2
    - @traderspost/chart@0.11.2
    - @traderspost/orders@0.7.2

## 0.2.6

### Patch Changes

- ae5e386: The chart needs `@traderspost/ui` too, and takes its theme from there. Add it to your app when you use `/chart`
- Updated dependencies [42787fb]
- Updated dependencies [f53012f]
- Updated dependencies [ae5e386]
- Updated dependencies [2bd470e]
- Updated dependencies [72cc705]
    - @traderspost/ui@0.1.0
    - @traderspost/react@0.11.0

## 0.2.5

### Patch Changes

- Updated dependencies [45fcbfa]
- Updated dependencies [45fcbfa]
    - @traderspost/react@0.10.2
    - @traderspost/accounts@0.12.0
    - @traderspost/chart@0.11.1
    - @traderspost/orders@0.7.1

## 0.2.4

### Patch Changes

- Updated dependencies [cb5b363]
    - @traderspost/chart@0.11.0
    - @traderspost/react@0.10.1

## 0.2.3

### Patch Changes

- 31e6cd4: The example apps have their new names, such as `traderspost-chart-app`
- Updated dependencies [5cca97d]
    - @traderspost/sign-in@0.5.0

## 0.2.2

### Patch Changes

- Updated dependencies [895b720]
    - @traderspost/react@0.10.0

## 0.2.1

### Patch Changes

- Updated dependencies [83187fa]
    - @traderspost/react@0.9.0
    - @traderspost/chart@0.10.0

## 0.2.0

### Minor Changes

- Needs `@traderspost/sdk` 0.7.0, whose live stream has messages of a new shape.

### Patch Changes

- Updated dependencies [7790398]
- Updated dependencies
- Updated dependencies [a413b84]
    - @traderspost/accounts@0.11.0
    - @traderspost/react@0.8.0
    - @traderspost/chart@0.9.0
    - @traderspost/orders@0.7.0
    - @traderspost/sign-in@0.4.0

## 0.1.0

### Minor Changes

- 3b8ac04: `@traderspost/react-native` is new: the components of a trading app for iPhone, Android and the Mac, with a menu, sheets, an order form, the live chart in a web view and the sign-in.

    For apps on a phone: `Session` signs in without a page and keeps the tokens where the app says, `takeBack()` of the stream takes it back when the app is opened again, `@traderspost/chart/prices` has the price of a symbol without the chart, and books and charts take a `LiveSource`, so that a chart in a web view can use the stream of the app. Nothing needs `Intl.ListFormat` or `Array.fromAsync` any more, which the JavaScript of a phone lacks. The mock signs in to an app with a scheme of its own, such as `com.example.app://signed-in`. `Signals` takes a `player` that makes its sounds, `@traderspost/chart/prices` has the `SymbolDetails` too, and `ChartToolbar` hands the picture of the chart to the app with `onPicture`. The change of the charted symbol goes by the right close for a price of the night, as the watchlist did, and an iPhone does not draw the arrow of a line as an emoji. The full-screen button is hidden on an iPhone, where it did nothing.

### Patch Changes

- Updated dependencies [3b8ac04]
    - @traderspost/accounts@0.10.0
    - @traderspost/chart@0.8.0
    - @traderspost/react@0.7.0
    - @traderspost/sign-in@0.3.0
    - @traderspost/orders@0.6.3
