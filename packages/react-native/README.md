# @traderspost/react-native

The React Native components of a trading app on TradersPost, for iPhone, Android and the Mac: order form, live chart, option chain, watchlist, sheets,
menu and sign-in. Part of the [TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

A whole app made with it: [traderspost-react-native-app](https://github.com/TradersPost/traderspost-react-native-app).

## What you need

An app of [Expo](https://docs.expo.dev) 58 or newer with builds of its own, as Expo Go does not have all of the parts. Take only the parts you want, each
with what it needs:

| Import                      | What is in it                                                        | It needs besides `accounts`, `sdk`, `expo-glass-effect`, `expo-haptics`, `react-native-svg` and `react-native-safe-area-context`                                      |
| --------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@traderspost/react-native` | The theme, the menu, screens, sheets, lists and the first screen     |                                                                                                                                                                       |
| `/setup`                    | What a phone lacks for the SDK, and where the app keeps its settings | `expo-crypto`, `expo-sqlite`                                                                                                                                          |
| `/sign-in`                  | The sign-in, with its tokens in the keychain                         | `@traderspost/sign-in`, `expo-linking`, `expo-secure-store`, `expo-web-browser`                                                                                       |
| `/orders`                   | The order form, the question before an order, positions and options  | `@traderspost/orders`                                                                                                                                                 |
| `/chart`                    | The live chart, all about a symbol, and price alerts                 | `@traderspost/chart`, `@traderspost/orders`, `@traderspost/react`, `@traderspost/ui`, `@luxalgo/vela`, `react-dom`, `expo-file-system`, `expo-sharing`, `expo-sqlite` |
| `/sounds`                   | The sounds and voices of `Signals`                                   | `expo-audio`, `expo-file-system`                                                                                                                                      |

Add the packages of Expo with `npx expo install`, which picks the versions that fit.

`metro.config.js`:

```js
const { withTradersPost } = require('@traderspost/react-native/metro')
const { getDefaultConfig } = require('expo/metro-config')

module.exports = withTradersPost(getDefaultConfig(__dirname))
```

In `app.json`, a `scheme` that only your app has, such as `com.example.myapp`. To build the app for the Mac too, add `"@traderspost/react-native"` to its
`plugins`.

## A small app

```tsx
// The setup comes before all else.
import '@traderspost/react-native/setup'
import {
    type AccountBook,
    openAccounts,
    Portfolio,
} from '@traderspost/accounts'
import {
    Page,
    PositionsCard,
    theme,
    useStore,
    Welcome,
} from '@traderspost/react-native'
import { AppSignIn } from '@traderspost/react-native/sign-in'
import { useEffect, useState } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'

const signIn = new AppSignIn({
    api: 'https://api.traderspost.io',
    appName: 'My trading app',
    scheme: 'com.example.myapp',
})

export default function App() {
    useStore(signIn)
    useStore(theme)

    return (
        <SafeAreaProvider>
            {signIn.isSignedIn ? (
                <Positions key={signIn.id} />
            ) : (
                <Welcome
                    title="My trading app"
                    lead="All positions, live."
                    onSignIn={signIn.start}
                />
            )}
        </SafeAreaProvider>
    )
}

function Positions() {
    const [books, setBooks] = useState<AccountBook[]>([])
    useEffect(() => {
        openAccounts(signIn.client, signIn.scopes).then(
            ({ stream, accounts }) =>
                setBooks(new Portfolio(signIn.client, stream, accounts).books),
        )
    }, [])

    return (
        <Page>
            {books.map(book => (
                <Account key={book.account.key} book={book} />
            ))}
        </Page>
    )
}

function Account({ book }: { book: AccountBook }) {
    // Prices come faster than anyone reads: four times a second is enough.
    useStore(book, 250)

    return <PositionsCard book={book} onPosition={console.log} />
}
```

## The components

A component only draws. What it shows is a store of `accounts`, `orders` or `chart`, and what a tap does is a function you give it, so each one works in
any app and with any router.

| Component                                                    | What it is                                                                                             |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `Welcome`                                                    | The first screen: well-known brokers, your words and the way to sign in                                |
| `MenuFrame`, `MenuItem`                                      | The menu: a bar that floats over the screens of a phone, and a column beside them on a Mac or a tablet |
| `Page`                                                       | A screen that scrolls and leaves room for the menu                                                     |
| `Hero`                                                       | What accounts are worth together, how the day goes, and which has how much of it                       |
| `PositionsCard`, `OrdersCard`, `WatchlistCard`               | The lists of an account and of a watchlist, live                                                       |
| `Sheet`                                                      | Slides up over the app, and is pulled down to close. Put anything in it                                |
| `AccountSheet`, `BalanceSheet`                               | Chooses an account, and shows its balances with a way to cancel or close all                           |
| `SymbolSheet`                                                | The search of a symbol                                                                                 |
| `SettingsSheet`                                              | The theme, the sounds, settings of your own and the way out                                            |
| `SignalToasts`                                               | What filled and which price was reached, over everything                                               |
| `Row`, `Card`, `Heading`, `Empty`, `Fact`, `AccountLine`     | What lists and sheets are made of                                                                      |
| `Button`, `Press`, `Choice`, `Pick`, `Toggle`, `NumberInput` | Buttons and fields                                                                                     |
| `Words`, `Profit`, `Icon`, `BrokerLogo`                      | Texts, an amount in green or red, drawings, and the logo of a broker by its name                       |
| `Arrive`, `Flash`, `Slider`, `Waiting`, `springTo`           | How things move. They stand still for people who asked their device for less motion                    |
| `OrderSheet`, `OrderForm`, `ReviewButton` of `/orders`       | Writes an order: only the fields the broker takes, the size from a risk, exits and what it costs       |
| `ReviewSheet` of `/orders`                                   | Asks before anything is sent: `<ReviewSheet asked={asked} confirmation={trader.confirmation} />`       |
| `DetailsSheet`, `EditSheet`, `PositionSheet` of `/orders`    | All about an order, a change of one, and a position with what can be done with it                      |
| `ChainSheet` of `/orders`                                    | The option chain: a tap on a bid or an ask gives the contract, the side and the price                  |
| `ChartPane` of `/chart`                                      | The chart with your trades on it, its tools and up to four charts at once                              |
| `AboutSheet` of `/chart`                                     | All about a symbol: its price, day, year and what you hold of it                                       |
| `AlertsSheet` of `/chart`                                    | Sets a price alert, and lists those that wait                                                          |

`useStore(store, wait)` draws a component again when a store changes, `useSaid` only when one thing it says is another, and `useWide`, `useTop` and
`useBottom` tell how much room there is.

## Your own look

```ts
import { setColors } from '@traderspost/react-native'

setColors({ dark: { accent: '#ff7a00', page: '#101014' } })
```

Call it before anything is drawn. `C` has the colors of the moment, and `themed(() => StyleSheet.create({ ... }))` makes styles that follow the light and the
dark theme.

## Good to know

- **The chart has no sign-in.** It needs a page, so it runs in a web view and asks the app for its data. The app only lets it read, only from the
  TradersPost API. What is done on the chart comes to your app, which asks before it sends anything.
- **All share one live connection,** however many charts there are. Phones cut it when the app is in the background: call `stream.takeBack()` when it
  is opened again.
- **Settings are on the device.** `openServerStorage` of `accounts` keeps them on your server instead: call it after `/setup`.
- **For the Mac,** the plugin builds with Mac Catalyst. It also fixes a line of `react-native-screens` that the Mac does not have, until
  [their fix](https://github.com/software-mansion/react-native-screens/pull/5565) is out.
- **The brokers are what TradersPost connects to, not partners** of it or of your app. Their names and logos belong to them.

## License

[Apache 2.0](LICENSE)
