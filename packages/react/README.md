# @traderspost/react

The React parts that most apps on TradersPost need, and that take longer than they look. Part of the
[TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

```bash
npm install @traderspost/react @traderspost/accounts @traderspost/sdk react
```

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
import '@traderspost/react/theme.css'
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

|                                                |                                                                                                                                     |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `startApp`                                     | Starts an app, as above                                                                                                             |
| `SignInPage`, `useSignIn`                      | The page that asks to sign in, with your words. The hook is for a page of your own                                                  |
| `TopBar`, `StatusLight`                        | The top of a page: the logo, whether it is live, and the way out                                                                    |
| `WaitingPage`                                  | The page before the accounts are read, or with why they could not be                                                                |
| `useStore(store, wait)`                        | Draws a component again when a `Store` of the kit changes, with `wait` at most once in so many ms                                   |
| `AccountMenu`                                  | The accounts by live and paper, each with the logo of its broker. It has the keys of a `<select>`. With `chosen={null}` it adds one |
| `AccountLine`                                  | One account in a line, and whether it is live or paper                                                                              |
| `Totals`                                       | What accounts are worth together, today and open, for each currency, and which account is missing                                   |
| `SymbolPicker`                                 | The search of a symbol, with suggestions while typing                                                                               |
| `Dialog`                                       | A dialog that closes with Escape and a click beside it, unless `canClose` is false                                                  |
| `Figures`, `Details`, `OrderHead`, `SideBadge` | An order or a position in a dialog                                                                                                  |
| `Logo`, `BrokerLogo`, `BrokerArc`              | The logo of TradersPost, that of a broker by its name, and well-known brokers on a curve                                            |
| `Pending`                                      | Holds the place of a number that is on its way, so that nothing moves when it comes                                                 |
| `BROKERS`, `logoOf`                            | Names of brokers TradersPost connects to, and the address of a logo                                                                 |

Two parts need another package of the kit, so they are apart:

|                                                              |                                                                                                                                                                                     |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ReviewDialog` of `@traderspost/react/orders`                | Asks before anything is sent: `<ReviewDialog confirmation={trader.confirmation} />`. When a position with open exits is closed, the person chooses whether those are canceled first |
| `ChartStage`, `useChartStatus` of `@traderspost/react/chart` | The place of a `TradingChart`, with what is wrong when it cannot be shown                                                                                                           |

## Good to know

- **The colors are variables,** such as `--tp-page`, `--tp-accent` and `--tp-up`: `theme.css` has them all, and a dark look for plain elements. Set them
  again after it for your own colors, or leave it out. The classes start with `tp-`.
- **The font is yours to load.** The theme asks for Inter, and takes that of the system without it.
- **The logos come from TradersPost.** With a content security policy, allow images from `new URL(logoOf('any')).origin`.
  [`@traderspost/vite`](https://github.com/TradersPost/traderspost-app-kit/tree/main/packages/vite) does that.
- **The brokers are what TradersPost connects to, not partners** of it or of your app. Their names and logos belong to them.

## License

[Apache 2.0](LICENSE)
