# @traderspost/orders

An order form without its screen, for any broker TradersPost supports. It knows what the broker takes, sizes an order by what it may lose, and sends
an order once, after the person confirmed it. Part of the [TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

```bash
npm install @traderspost/orders @traderspost/accounts @traderspost/sdk
```

It is not on npm yet. Until then take the file of each `@traderspost` package from the
[newest release](https://github.com/TradersPost/traderspost-app-kit/releases/latest), whose text has the whole command. The SDK is on npm.

## Preview, confirm, send once

```ts
import { Trader } from '@traderspost/orders'
import { reviewOf, sentText } from '@traderspost/orders/text'

// `book` is an AccountBook of @traderspost/accounts. The trader acts in the account it follows.
const trader = new Trader(client, book, {
    onSent: (what, sent) => say(sentText(what, sent)),
})
const { confirmation } = trader

trader.close(position) // Only asks the broker what would happen.

confirmation.onChange(() => {
    // Draw it: null, or a question with a title, figures, notes and what its button says.
    draw(confirmation.asked && reviewOf(confirmation.asked))
})
yesButton.onclick = () => confirmation.send()
backButton.onclick = () => confirmation.close()
```

Closing a position, or all of them, first cancels its open exits, such as a stop loss. That is for the person to choose: `reviewOf` has a `choice` with a
label for a checkbox, and `confirmation.chooseCancel(isOn)` takes the answer. It is on each time something is asked.

The trader has `order`, `modify`, `cancel`, `cancelAll`, `close`, `closeAll`, `reduce` and `reverse`. It never sends without a question:

| `asked.step` | What it means                                                         |
| ------------ | --------------------------------------------------------------------- |
| `checking`   | The broker is asked. `reviewOf` has what is known already             |
| `ready`      | It can be sent. This is the only step in which `send()` does anything |
| `sending`    | It is on its way, and cannot be closed                                |
| `over`       | It cannot be sent, or not again. `asked.end` says how it ended        |

When all went well, `asked` is null again and `onSent` is called. **When `asked.end.kind` is `unclear`, no answer came and the broker may have the
order.** Tell the person to look at their orders first, as `reviewOf` does. Do not send it again for them.

## One tap

For an app with large buttons, where a question before each order is too slow. The question is asked once instead, when the person turns it on: for one
symbol, in one account, up to a size.

```ts
import { QuickTrader } from '@traderspost/orders'
import { notQuickText, quickText } from '@traderspost/orders/text'

const quick = new QuickTrader({
    client,
    book,
    capabilities,
    onEnd: end => say(quickText(end)),
})
await capabilities.of(account, 'futures') // Whenever something else is traded.

// Only after your app said that each tap sends an order at once, and the person said yes. Never by itself, as after a reload.
quick.arm(instrument, 5) // Never more than 5, long or short.

buyButton.onclick = () => quick.enter('buy', '1')
reverseButton.onclick = () => quick.reverse()
flattenButton.onclick = () => quick.flatten()
quick.whyNot('buy', '1') // Null, or why the button does nothing. `notQuickText` says it.
```

| Call                            | What it does                                                                                                      |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `enter(side, quantity, exits?)` | One market order. `exitsAt` works out a take profit and a stop loss so many ticks away                            |
| `reverse()`                     | Cancels the orders in the symbol, then turns the position around, with one order or two                           |
| `flatten()`                     | Cancels the orders in the symbol, then closes the position. Works while another order is on its way               |
| `now`                           | What is on its way, until the position shows it. There is one at a time, so a second tap cannot act on an old one |

- **It turns itself off** when the account or the symbol changes. Without a live connection only `flatten` works.
- **An order without an answer is not sent again.** Nothing new is opened until the person looked and turned it on again.
- **A tap against the position is refused while its stop loss or take profit is for more than would be left,** as they could open a new position later.
  `reverse` and `flatten` cancel them.
- **`reverse` is one order where the broker takes one that goes through flat,** as for futures at Tradovate. Elsewhere it closes the position, and
  sends the order for the other side only when the position is seen to be closed. It can end there: `isClosed` of the `QuickEnd` says so, and
  `quickText` too. Where the broker sells nothing short, as with most crypto, a long position cannot be reversed.
- **The size is that of the position the tap leads to,** by the orders of this trader. Other orders that work in the symbol are not counted.

## The same trades in your other accounts

For a person with several accounts, as with more than one broker. What happens in one of them, the source, is done in the others too, in a size of
their own. **All accounts have to be of the person who is signed in.** Do not use it to trade for somebody else: TradersPost does not allow that.

```ts
import { Copier } from '@traderspost/orders'
import { copyText, gotOutText } from '@traderspost/orders/text'

// `books` are those of a Portfolio of @traderspost/accounts, one for each account.
const [source, ...others] = portfolio.books
const copier = new Copier({
    client,
    capabilities,
    source,
    targets: others.map(book => ({
        book,
        settings: { ratio: 0.5, max: 5, how: 'orders' }, // Half the size, and never more than 5.
    })),
    onEvent: event => log(event.account.label, copyText(event)),
})

// Only after your app said what it does, and the person said yes. Never by itself, as after a reload.
copier.start()
copier.stop()

const [target] = copier.targets
target.differences // What it holds and should not, or the other way around.
target.match(difference) // Brings it in line with one order. The person asks for it.
target.pause()
target.flatten() // Pauses it, cancels its orders and closes its positions.
copier.flattenAll() // Turns copying off, then the same in every account. Ask first.
```

| `how`    |                                                                                                                            |
| -------- | -------------------------------------------------------------------------------------------------------------------------- |
| `orders` | An order is copied when it is placed, with its prices, exits, changes and cancel. A stop loss is then at each broker       |
| `fills`  | A market order is sent when the order in the source is filled. Nothing waits at the other broker, and the price can differ |

What a broker does not take as an order, such as a stop order for coins, is copied when it fills.

- **What gets out only gets out.** A sell that closes a position in the source never opens a short in another account, however much it holds.
- **An order without an answer is not sent again.** Nothing new is opened in that account until `resume()`. What gets out still works.
- **Accounts can differ.** A limit order can fill in one and not in another. `isOutOfStep` says so, and nothing is corrected without the person.
- **When the source is out, an entry that still waits elsewhere is canceled.** The exits of an account that is still in stay.
- **A position counts as a whole.** What an account held of a symbol before is part of what `match` and an exit go by.
- **What was there before `start()` is not copied.** An order that works in both accounts already is taken for a copy, as after a reload.
- **It only works while your app is open** and both accounts are live. What fills while the connection is away is not entered late.
- **A ratio is cut to what can be traded.** Half of one contract is none.

## The form

```ts
import { Capabilities } from '@traderspost/accounts'
import { Ticket } from '@traderspost/orders'
import {
    sizeText,
    sumsOf,
    warningText,
    whyText,
} from '@traderspost/orders/text'

const ticket = new Ticket({
    book,
    trader,
    capabilities: new Capabilities(client, () => {}),
    priceOf: () => lastPrice, // Null while it is not known.
    pointValueOf: () => 1, // What a move of 1 is worth: 1 for a stock, 2 for the Micro Nasdaq.
})
await ticket.trade({ symbol: 'AAPL', assetClass: 'us_equity', about: '' })

ticket.can?.supportedOrderTypes // What to offer.
ticket.set({ type: 'limit', limit: '200', loss: '196', risk: '100' })
ticket.summary.quantity // '25': it loses $100 at the stop loss.
ticket.review() // Goes to trader.confirmation.
```

| Name                      | What it is                                                                             |
| ------------------------- | -------------------------------------------------------------------------------------- |
| `ticket.fields`           | What was typed, as text. `set` changes it                                              |
| `ticket.why`              | Why nothing can be ordered, or null. `whyText` says it                                 |
| `ticket.summary`          | The quantity, what the exits come to, and what is wrong                                |
| `ticket.draft`            | The order as numbers, for a chart to draw. The one of `@traderspost/chart` takes it    |
| `PositionActions`         | Close half, reverse, and move the stop loss to breakeven, where the broker can do them |
| `changeOf(order, values)` | What of a form for an open order is changed, for `trader.modify`                       |
| `summaryOf`, `inputOf`, … | The rules by themselves, as functions                                                  |

## Words

The package gives facts. `@traderspost/orders/text` says them in English: `reviewOf` for an order before it is sent, `formOf(ticket)` for the rows
of an order form, `positionMenu` and `tapButtons`. Leave it out when your app has words of its own.

## Good to know

- **Estimates are estimates.** They are worked out with the numbers of JavaScript from the last price. What the broker says in its preview counts.
- **An order against a position is not sent when the position changed** after it was shown, as it could then open a new one.
- **The token needs the scope `write:trading:paper`** or, for real money, `write:trading:live`. An account without its scope has
  `canTrade: false`, and the form says so.
- **Test with [`@traderspost/mock`](https://github.com/TradersPost/traderspost-app-kit/tree/main/packages/mock)** or a paper account.

## License

[Apache 2.0](LICENSE)
