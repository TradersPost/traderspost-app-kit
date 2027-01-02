# @traderspost/react

The React components of a trading app on TradersPost: order form, option chain, tables of positions and orders, dialogs, one-tap buttons, account menu and sign-in. Part of the
[TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

```bash
npm install @traderspost/react @traderspost/accounts @traderspost/sdk react
```

It is built on [`@traderspost/ui`](https://github.com/TradersPost/traderspost-app-kit/tree/main/packages/ui), which has the general components of an app, such as cards,
tabs and a sidebar. They come with it, and `styles.css` of this package has the looks of both.

It is not on npm yet. Until then take the file of each `@traderspost` package from the
[newest release](https://github.com/TradersPost/traderspost-app-kit/releases/latest), whose text has the whole command. The SDK is on npm.

```tsx
import { SymbolSearch } from '@traderspost/accounts'
import { AccountMenu, SymbolPicker, useStore } from '@traderspost/react'
import '@traderspost/react/styles.css'

const symbols = new SymbolSearch(client)

function Top({ accounts, market, choose }) {
    useStore(market) // Draws again when it changes.

    return (
        <header>
            <SymbolPicker
                account={market.account}
                symbol={market.ticker.symbol}
                find={(text, account) => symbols.find(text, account)}
                onPick={ticker => choose({ ticker })}
            />
            <AccountMenu
                accounts={accounts}
                chosen={market.account}
                onChoose={account => choose({ account })}
            />
        </header>
    )
}
```

## A whole app around your page

```tsx
import { patientFetch, openAccounts } from '@traderspost/accounts'
import { SignInPage, startApp, TopBar } from '@traderspost/react'
import { createClient } from '@traderspost/sdk'
import { LOOK_SCOPES, SignIn } from '@traderspost/sign-in'
import '@traderspost/ui/theme.css'
import '@traderspost/react/styles.css'

const signIn = new SignIn({ appName: 'My trading app' })

startApp({
    signIn,
    welcome: reason => (
        <SignInPage
            title="All your accounts."
            lead="What they are worth, live."
            help="It only looks. It cannot trade."
            reason={reason}
            onSignIn={() => signIn.start(LOOK_SCOPES)}
        />
    ),
    open: async ({ show }) => {
        const client = createClient({
            ...signIn.clientOptions,
            fetch: patientFetch,
        })
        const { stream, accounts } = await openAccounts(client, signIn.scopes)
        show(<MyPage client={client} stream={stream} accounts={accounts} />)
    },
})
```

It asks to sign in, waits for the accounts, and says what went wrong with a button to try again.

## What is in it

[All components with pictures and code](https://github.com/TradersPost/traderspost-app-kit/blob/main/docs/components.md).

| Component                                                       | What it is                                                                                                                                                      |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `startApp`                                                      | Starts an app, as above                                                                                                                                         |
| `SignInPage`, `useSignIn`                                       | The page that asks to sign in, with your words. The hook is for a page of your own                                                                              |
| `TopBar`, `StatusLight`                                         | The top of a page: the logo, whether it is live, and the way out                                                                                                |
| `WaitingPage`                                                   | The page before the accounts are read, or with why they could not be                                                                                            |
| `useStore(store, wait)`                                         | Draws a component again when a `Store` of the kit changes, with `wait` at most once in so many ms                                                               |
| `AccountMenu`                                                   | The accounts by live and paper, each with the logo of its broker. It has the keys of a `<select>`. With `chosen={null}` it adds one                             |
| `AccountLine`                                                   | One account in a line, and whether it is live or paper                                                                                                          |
| `Totals`                                                        | What accounts are worth together, today and open, for each currency, and which account is missing                                                               |
| `SymbolPicker`                                                  | The search of a symbol, with suggestions while typing                                                                                                           |
| `PositionsTable`, `OpenOrdersTable`, `PastOrdersTable`          | What is in an `AccountBook`, with your buttons in `actions`. They say so while they load, when there is nothing, and when it could not be read                  |
| `Table`                                                         | The table under those, for rows of your own. On a phone it is a list of cards                                                                                   |
| `BalanceStrip`                                                  | What the account is worth, open and today, and its buying power                                                                                                 |
| `PositionCard`                                                  | What is held of one symbol, large, with its profit                                                                                                              |
| `AccountName`, `AccountNames`                                   | One account with its logo, or how many                                                                                                                          |
| `ChainDialog`                                                   | The option chain of an `OptionChain` of `accounts`. A press on a bid or an ask gives the contract, the side and the price                                       |
| `Button`, `CloseButton`, `InfoButton`                           | Buttons that look alike: `look` is `plain`, `main`, `danger`, `buy`, `sell` or `link`                                                                           |
| `NumberField`, `SelectField`, `Segments`, `SideChoice`, `Check` | The fields of a form                                                                                                                                            |
| `Profit`, `Status`                                              | An amount in green or red, and how an order stands                                                                                                              |
| `Dialog`                                                        | A dialog that closes with Escape, unless `canClose` is false, and with `isLight` by a click beside it. Its title is a `DialogTitle` of `@traderspost/ui/dialog` |
| `Figures`, `Details`, `OrderHead`, `SideBadge`                  | An order or a position in a dialog                                                                                                                              |
| `Logo`, `BrokerLogo`, `BrokerArc`                               | The logo of TradersPost, that of a broker by its name, and well-known brokers on a curve                                                                        |
| `Pending`                                                       | Holds the place of a number that is on its way, so that nothing moves when it comes                                                                             |
| `BROKERS`, `logoOf`                                             | Names of brokers TradersPost connects to, and the address of a logo                                                                                             |
| `WatchlistPanel`                                                | A `Watchlist` of `accounts`: prices, the change today, and a box to add a symbol                                                                                |
| `AlertDialog`                                                   | Sets a price alert, and lists those that wait                                                                                                                   |
| `SignalToasts`, `SignalSettings`                                | What filled and which price was reached, in the corner of the page, and the switches of its sound, voice and notifications                                      |
| `Theme`, `ThemeSwitch`                                          | Dark, light or as the device is                                                                                                                                 |
| `SettingsButton`                                                | Opens a dialog with the theme, the sounds, and settings of your own                                                                                             |

Three parts need another package of the kit, so they are apart:

| Component                                                                                                                                              | What it is                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OrderForm` of `@traderspost/react/orders`                                                                                                             | The whole order form for a `Ticket`: only the fields and order types the broker takes, the size worked out from a risk, exits, and what the order costs. What you put in it is above the fields |
| `OrderDialog`, `OrderEditor` of `@traderspost/react/orders`                                                                                            | An order with its history and its exits, and a form to change it                                                                                                                                |
| `FlattenDialog` of `@traderspost/react/orders`                                                                                                         | Asks before whole accounts are closed, with what is in them                                                                                                                                     |
| `TapButtons`, `TapSwitch` of `@traderspost/react/orders`                                                                                               | Buy, sell, reverse and flatten at one tap, and the switch that allows it                                                                                                                        |
| `ActionMenu` of `@traderspost/react/orders`                                                                                                            | A menu at a place on the page, such as that of `positionMenu`                                                                                                                                   |
| `ReviewDialog` of `@traderspost/react/orders`                                                                                                          | Asks before anything is sent: `<ReviewDialog confirmation={trader.confirmation} />`. When a position with open exits is closed, the person chooses whether those are canceled first             |
| `SymbolDialog` of `@traderspost/react/chart`                                                                                                           | A symbol: its price, bid and ask, the range of the day and the year, and what you hold of it                                                                                                    |
| `ChartStage`, `useChartStatus` of `@traderspost/react/chart`                                                                                           | The place of a `TradingChart`, with what is wrong when it cannot be shown                                                                                                                       |
| `ChartToolbar`, with `IndicatorDialog`, `CompareDialog`, `ReplayBar` and `ShortcutDialog`                                                              | What a person can do with the chart. Give it to `ChartStage` as its `toolbar`                                                                                                                   |
| `ResultFilters`, `ResultTotals`, `PnlCurve`, `PnlCalendar`, `BreakdownBars`, `HourBars`, `MetricList`, `QualityNote` of `@traderspost/react/analytics` | How somebody traded, all of one `Results`: a filter chosen in one changes the others                                                                                                            |
| `ResultsTable`, `ResultDialog` of `@traderspost/react/analytics`                                                                                       | The trades, a page at a time, and one of them with its entry and exit                                                                                                                           |
| `StrategyFields`, `TestFields`, `TestProgress`, `TestNotes` of `@traderspost/react/backtest`                                                           | A `Backtest`: its strategy and settings, how far it is, and what to know about its result. The components for results show what it made: `<PnlCurve results={test.results} />`                  |
| `ChartGridView`, `GridSwitch`                                                                                                                          | Several charts of a `ChartGrid` side by side                                                                                                                                                    |

See them all on one page, on made-up accounts: `npm run example:components` in the
[App Kit](https://github.com/TradersPost/traderspost-app-kit).

## An order form

```tsx
import { AccountBook, Capabilities } from '@traderspost/accounts'
import { Ticket, Trader } from '@traderspost/orders'
import { OrderForm, ReviewDialog } from '@traderspost/react/orders'

const book = new AccountBook(client, stream)
book.follow(accounts[0])
const trader = new Trader(client, book)
const ticket = new Ticket({
    book,
    trader,
    capabilities: new Capabilities(client, () => book.changed()),
    priceOf: () => chart.quote.price,
    pointValueOf: () => 1,
})
ticket.trade({ symbol: 'AAPL', assetClass: 'us_equity' })

const Trade = () => (
    <>
        <OrderForm ticket={ticket} book={book} />
        <ReviewDialog confirmation={trader.confirmation} />
    </>
)
```

Nothing is sent before the person said yes in the `ReviewDialog`.

## Your own look

`styles.css` is made with Tailwind and is ready to use: your app needs no Tailwind. If it has Tailwind 4, the two do not get in each other's way, as the
classes here start with `tp:` or `tp-`.

1. **Colors:** set the variables, such as `--primary` or `--buy`. [All of them](https://github.com/TradersPost/traderspost-app-kit/tree/main/packages/ui#colors).
2. **One component:** most take a `className`. All styles are in the CSS layer `components`, so your own rules and the utilities of your Tailwind win.
3. **Another markup, or not React:** what the components show is worked out in plain TypeScript in `accounts`, `orders` and `chart`: `Ticket` and
   `formOf` for the order form, `OptionChain`, `SymbolBox`, `positionColumns` and more. Draw those as you like.

## Good to know

- **The colors are variables,** such as `--background`, `--primary` and `--up`. `@traderspost/ui/theme.css` has them all, and the font and the color of a page. Set them
  again after it for your own colors, or leave it out. A light page has `data-theme="light"` on `<html>`, which `Theme` sets. Without the theme the components have the same colors.
- **The font is yours to load.** The theme asks for Inter, and takes that of the system without it.
- **The logos come from TradersPost.** With a content security policy, allow images from `new URL(logoOf('any')).origin`.
  [`@traderspost/vite`](https://github.com/TradersPost/traderspost-app-kit/tree/main/packages/vite) does that.
- **The brokers are what TradersPost connects to, not partners** of it or of your app. Their names and logos belong to them.

## License

[Apache 2.0](LICENSE)
