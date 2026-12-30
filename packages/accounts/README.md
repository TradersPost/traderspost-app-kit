# @traderspost/accounts

The accounts of a TradersPost customer, live: positions, orders, profit and balances, whatever the broker. Part of the
[TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

```bash
npm install @traderspost/accounts @traderspost/sdk
```

```ts
import { AccountBook, openAccounts } from '@traderspost/accounts'
import { createClient } from '@traderspost/sdk'

const client = createClient({ token })
// The scopes of your sign-in say where the person may trade.
const { stream, accounts } = await openAccounts(client, ['read:trading'])

const book = new AccountBook(client, stream)
book.onChange(() => {
    for (const position of book.positions.values()) {
        console.log(position.symbol, position.quantity, book.profitOf(position))
    }
    console.log('Worth', book.balance.now?.value)
})
book.follow(accounts[0])
```

Call `follow` again to show another account. Its token needs the scopes `read:account`, `read:trading`, `stream:market` and `stream:trading`.

## What is in it

|                                   |                                                                                                     |
| --------------------------------- | --------------------------------------------------------------------------------------------------- |
| `openAccounts(client, scopes)`    | Opens the live stream and reads the accounts. A customer without any gets one with market data only |
| `AccountBook`                     | The positions and orders of one account. `working`, `past`, `exitsOf`, `profitOf`, `priceOf`        |
| `book.balance.now`                | What the account is worth, moving with the prices. Null until it is read                            |
| `LiveStream`                      | Bars, quotes and trades over one connection: `bars`, `quotes`, `trades`                             |
| `Capabilities`                    | What a broker takes, and which fields of an order can be changed                                    |
| `History`, `barsOf`               | Candles a page at a time, each read once                                                            |
| `profitAt(position, price)`       | What a position makes at a price                                                                    |
| `messageOf`, `mayHaveBeenSent`, … | What went wrong, in words for a person                                                              |
| `Store`                           | What all of the above that changes is made of: `onChange(listener)` gives how to stop               |

## How it keeps up

- **Positions and orders** are read once and then follow the stream. They are read again when the stream was away or skipped a change.
- **Prices** come over the stream, and are those of the last trade. A position in something that did not trade keeps the value its broker gave.
- **Balances** are in no stream. They move with the prices of the open positions, and are read again after an order or a position changed.
- **When a send fails,** `mayHaveBeenSent(error)` says whether the broker can have got it. Do not send it again by yourself then: let the person
  look first.
