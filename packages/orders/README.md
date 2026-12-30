# @traderspost/orders

An order form without its screen, for any broker TradersPost supports. It knows what the broker takes, sizes an order by what it may lose, and sends
an order once, after the person confirmed it. Part of the [TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

```bash
npm install @traderspost/orders @traderspost/accounts @traderspost/sdk
```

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

|                                 |                                                                                                                   |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `enter(side, quantity, exits?)` | One market order. `exitsAt` works out a take profit and a stop loss so many ticks away                            |
| `reverse()`                     | Cancels the orders in the symbol, then turns the position around with one order, where the broker does that       |
| `flatten()`                     | Cancels the orders in the symbol, then closes the position. Works while another order is on its way               |
| `now`                           | What is on its way, until the position shows it. There is one at a time, so a second tap cannot act on an old one |

- **It turns itself off** when the account or the symbol changes. Without a live connection only `flatten` works.
- **An order without an answer is not sent again.** Nothing new is opened until the person looked and turned it on again.
- **A tap against the position is refused while its stop loss or take profit is for more than would be left,** as they could open a new position later.
  `reverse` and `flatten` cancel them.
- **The size is that of the position the tap leads to,** by the orders of this trader. Other orders that work in the symbol are not counted.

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

|                           |                                                                                        |
| ------------------------- | -------------------------------------------------------------------------------------- |
| `ticket.fields`           | What was typed, as text. `set` changes it                                              |
| `ticket.why`              | Why nothing can be ordered, or null. `whyText` says it                                 |
| `ticket.summary`          | The quantity, what the exits come to, and what is wrong                                |
| `ticket.draft`            | The order as numbers, for a chart to draw. The one of `@traderspost/chart` takes it    |
| `PositionActions`         | Close half, reverse, and move the stop loss to breakeven, where the broker can do them |
| `changeOf(order, values)` | What of a form for an open order is changed, for `trader.modify`                       |
| `summaryOf`, `inputOf`, … | The rules by themselves, as functions                                                  |

## Words

The package gives facts. `@traderspost/orders/text` says them in English. Leave it out when your app has words of its own.

## Good to know

- **Estimates are estimates.** They are worked out with the numbers of JavaScript from the last price. What the broker says in its preview counts.
- **An order against a position is not sent when the position changed** after it was shown, as it could then open a new one.
- **The token needs the scope `write:trading:paper`** or, for real money, `write:trading:live`. An account without its scope has
  `canTrade: false`, and the form says so.
- **Test with [`@traderspost/mock`](https://github.com/TradersPost/traderspost-app-kit/tree/main/packages/mock)** or a paper account.

## License

[Apache 2.0](LICENSE)
