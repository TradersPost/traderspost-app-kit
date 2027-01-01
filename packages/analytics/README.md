# @traderspost/analytics

How somebody traded, from TradersPost Analytics: the metrics, the line of the profit, a calendar, what each symbol or strategy made, and every trade.
Part of the [TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

```bash
npm install @traderspost/analytics @traderspost/accounts @traderspost/sdk
```

It is not on npm yet. Until then take the file of each `@traderspost` package from the
[newest release](https://github.com/TradersPost/traderspost-app-kit/releases/latest), whose text has the whole command. The SDK is on npm.

```ts
import { Results } from '@traderspost/analytics'
import { createClient } from '@traderspost/sdk'

const results = new Results(createClient({ token }), { range: 'this_month' })
results.onChange(() => {
    console.log('Made', results.summary.now?.metrics.netPnl)
    for (const { symbol, netPnl } of results.trades.now ?? []) {
        console.log(symbol, netPnl)
    }
})
// Everything is read again for the new filters.
results.choose({ symbol: 'NQH2027', side: 'buy' })
```

The token needs the scope `read:analytics`, and `read:trading` for the list of the accounts. TradersPost works out the results from the fills at the brokers, and nothing is added up here.

To see new trades, let the live stream tell of them. That needs the scope `stream:events`:

```ts
const { stream } = await openAccounts(client, scopes)
stream.analytics(() => results.refresh())
```

For React, the components are in [`@traderspost/react/analytics`](../react).

## What is in it

| Name                                        | What it does                                                                                                         |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `Results`                                   | Reads all of it for one set of filters, and changes when an answer comes                                             |
| `choose(filters)`                           | Other filters: `range`, `account`, `strategy`, `assetClass`, `symbol` and `side`. Null is all                        |
| `summary`, `curve`, `breakdown`, `calendar` | Each has a `state`, what is there `now`, and the `error`. While it is read again, `now` is still the old one         |
| `trades`, `hasMore`, `more()`               | The trades, 50 at a time, the newest first                                                                           |
| `setGroupBy(by)`, `chooseGroup(group)`      | What the breakdown is by, and only the trades of one of its groups                                                   |
| `setMonth(month)`, `setDay(day)`            | The month of the calendar, and the day whose trades are shown                                                        |
| `refresh()`                                 | Reads all of it again after new trades, without a sign of it on the page                                             |
| `isAvailable`                               | False when the account does not have Analytics                                                                       |
| `curveOf`, `monthOf`, `scaleOf`             | Where the line, the weeks and the bars are, for a drawing of your own                                                |
| `@traderspost/analytics/text`               | All of it in English: `resultText`, `mainMetrics`, `allMetrics`, `qualityTexts`, `filterTexts`, `rangeText` and more |

## What to know

- The net of a trade is null while it is open, or when its exit or its fees are not known. That is not zero: `unknownText(trade)` says why.
- `summary.now.dataQuality` says what is missing from the numbers, such as an account that has to be connected again. Show `qualityTexts` of it.
- Days are those of the TradersPost account, not those of the browser. `dayText` and `periodText` write them as they are.
- The id of a trade is gone after TradersPost worked out the trades again. Do not keep it.

## License

[Apache 2.0](LICENSE)
