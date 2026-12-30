# @traderspost/react

Small React parts that most apps on TradersPost need, and that take longer than they look. Part of the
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

|                         |                                                                                                                                     |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `useStore(store, wait)` | Draws a component again when a `Store` of the kit changes, with `wait` at most once in so many ms                                   |
| `AccountMenu`           | The accounts by live and paper, each with the logo of its broker. It has the keys of a `<select>`. With `chosen={null}` it adds one |
| `SymbolPicker`          | The search of a symbol, with suggestions while typing                                                                               |
| `BrokerLogo`            | The logo of a broker or prop firm by its name, or its first letter when there is none                                               |
| `BrokerArc`             | Well-known brokers on a curve, for a page that asks to sign in. Its parent needs `position: relative`                               |
| `Pending`               | Holds the place of a number that is on its way, so that nothing moves when it comes                                                 |
| `BROKERS`, `logoOf`     | Names of brokers TradersPost connects to, and the address of a logo                                                                 |

## Good to know

- **The colors are variables:** `--tp-page`, `--tp-raised`, `--tp-line`, `--tp-text`, `--tp-muted`, `--tp-accent` and `--tp-button`. The classes start
  with `tp-`.
- **The logos come from TradersPost.** With a content security policy, allow images from `new URL(logoOf('any')).origin`.
- **The brokers are what TradersPost connects to, not partners** of it or of your app. Their names and logos belong to them.

## License

[Apache 2.0](LICENSE)
