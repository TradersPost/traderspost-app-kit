# @traderspost/runner

Tries a strategy of [`@traderspost/engine`](../engine) on real bars, and runs it on live ones. A test gives what the strategy would have made in the form
of TradersPost Analytics, so that the same components show it. A live run sends each trade as a signal to a strategy at TradersPost. Part of the [TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

```bash
npm install @traderspost/runner @traderspost/engine @traderspost/accounts @traderspost/analytics @traderspost/sdk
```

It is not on npm yet. Until then take the file of each `@traderspost` package from the
[newest release](https://github.com/TradersPost/traderspost-app-kit/releases/latest), whose text has the whole command. The SDK is on npm.

```ts
import { Backtest } from '@traderspost/runner'
import averages from './strategies/averages.ts'

const test = new Backtest(client, {
    strategy: averages,
    ticker: { symbol: 'AAPL', assetClass: 'us_equity', about: 'Apple Inc.' },
    account: null,
    timeframe: '1h',
    session: 'regular',
    from: '2026-01-02',
    to: '2026-06-30',
    inputs: {},
    settings: { commission: { perOrder: 1 }, slippage: 1 },
})
test.onChange(() => {
    if (test.state === 'ready') {
        console.log(test.result.summary)
    }
})
// The bars are there already, so this takes a moment.
test.setInput('fast', 12)
```

For React, `StrategyFields`, `TestFields` and `TestNotes` are in [`@traderspost/react/backtest`](../react), and the components for results take
`test.results`: `<PnlCurve results={test.results} />`.

## Bars that stay

A test keeps its bars while the page is open. With a store they are there the next time too, and only the newest ones are read:

```ts
import { Backtest, PageBars } from '@traderspost/runner'

// An id of the person who is signed in.
const store = new PageBars(userId)
const test = new Backtest(client, plan, { store })
```

- **They are for that person only.** In a browser, those of one person are deleted when another one comes. Call `store.clear()` when somebody signs out. After
  that a `PageBars` keeps nothing anymore: make a new one for the next sign-in. Do not put them on a server for everybody.
- In Node it is `new FileBars(folder)` of `@traderspost/runner/node`, with a folder for each person.
- Each time, some of them are compared with those of TradersPost first. After a split all are others, and everything is read again. So is everything after
  30 days, as one bar of long ago that was corrected can be missed until then. Bars of the last three days are never kept.
- `workers` of the same options are for a `Study`, which then uses several cores. See [the engine](../engine#on-several-cores).

## On live bars

`Forward` runs the same strategy on the bars as they come. Its orders fill in a simulation at the live price, and each fill is a signal to a strategy at
TradersPost, as an alert of TradingView would be. That strategy decides what is really traded: its subscriptions, their sizes and their approvals.

```bash
export TRADERSPOST_TOKEN=…
# Only simulates
npx traderspost-run averages.ts --symbol AAPL --timeframe 5m
# Sends signals, and goes on where it was after a restart
npx traderspost-run averages.ts --symbol AAPL --timeframe 5m --send-to <strategy id> --journal averages.jsonl
```

```ts
import { LiveStream } from '@traderspost/accounts'
import { Forward } from '@traderspost/runner'
import { FileJournal } from '@traderspost/runner/node'

const live = new LiveStream(client)
await live.open()
const run = new Forward(
    client,
    live,
    {
        strategy: averages,
        ticker: { symbol: 'AAPL', assetClass: 'us_equity', about: '' },
        account: null,
        timeframe: '5m',
        session: 'regular',
        inputs: {},
        settings: {},
        // The id of a strategy at TradersPost, or null to only simulate.
        sendTo: strategyId,
    },
    { journal: new FileJournal('averages.jsonl') },
)
run.onChange(() => console.log(run.state, run.position, run.signals))
```

- **A stop is only watched while the program runs.** It is not at the broker. Give the strategy at TradersPost a stop loss of its own to be safe.
- **A strategy that trades with real money is refused** unless `allowLive` is true. The token needs the scope to trade in that mode too.
- Nothing is sent twice. A signal without an answer is `unclear`, and a person has to look. One that certainly never left is tried again: an exit until
  it arrives, an entry for half a minute.
- After a break, entries that are late are `missed`, as the price is another one by now. Exits are always sent.
- A fill at a broker has another price than the simulation, and the broker can refuse. Compare `run.signals` with the trades of the strategy: the
  `signalId` is the same.
- **A signal leaves about a millisecond after the price came**, and the journal adds what the disk takes: a signal is on the disk before it is sent, also
  for when the power goes. That is less than a millisecond to some on a server, and about five on a Mac. `npm run bench:live` measures it. How long the way
  to TradersPost takes, and its broker, comes on top and is much more.
- Before a bar ends, and every three seconds while there is a position, it asks TradersPost for the market clock. So the connection is open when a signal
  has to leave. That is at most 24 of the 300 questions a minute, for all runs of a program together.
- A bar is closed when the stream says so, or when the next one begins. No clock closes it before, as its last price can still be on the way.
- A run starts without a position, and its first order can come when the bar that is forming closes.
- A part of a position is closed as a percentage, so the account may trade another size. Futures are closed by their number of contracts.
- For adding to a position and for turning around, the subscription has to allow that.
- Changing the inputs or the settings is another run, and needs a journal of its own. After changing the code of a strategy, start a new one too.
- When the journal cannot be written, the run fails and sends nothing more, also not with `stop({ isGettingOut: true })`, as nobody would know of that signal after a restart. A position that is open then stays open: close it at your broker, or start the run again.

## What is in it

| Name                                                             | What it does                                                                                                                         |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `Backtest`                                                       | A test that runs again whenever something is changed. It is a `Store`                                                                |
| `change(plan)`, `setInput(name, value)`, `setSettings(settings)` | Change something. Another strategy starts with inputs and settings of its own                                                        |
| `state`, `progress`, `error`                                     | `reading`, `running`, `ready` or `failed`, how far that is, and what went wrong                                                      |
| `result`                                                         | All that the engine says: trades, fills, equity, the summary, and what was refused                                                   |
| `measures`                                                       | Everything there is to say about the result, as `measuresOf` of the engine has it                                                    |
| `isFine` and `others` of a plan                                  | Reads smaller bars to see what filled first, and trades more symbols with the same money                                             |
| `Study`                                                          | Looks for better inputs of a test, walks forward, and looks for mistakes. It is a `Store`                                            |
| `results`                                                        | The `Results` of [`@traderspost/analytics`](../analytics), of the closed trades of the test                                          |
| `run()`, `close()`                                               | Runs it again, and stops it                                                                                                          |
| `Forward`                                                        | A run on live bars. It is a `Store`, with `state`, `link`, `result`, `position`, `signals`                                           |
| `stop({ isGettingOut })`                                         | Ends a live run, and can close what is open                                                                                          |
| `FileJournal` of `@traderspost/runner/node`                      | Remembers a live run in a file. Only one program can have it at a time                                                               |
| `PageBars`, `FileBars` of `@traderspost/runner/node`             | Where bars stay for the next time                                                                                                    |
| `BarReader`                                                      | Only the bars, read once and kept, with some before the first day for the indicators                                                 |
| `TestedAnalytics`                                                | Any result of the engine as Analytics would answer it                                                                                |
| `@traderspost/runner/text`                                       | In English: `noteTexts`, `testProblemText`, `stateText`, `inputText`, `forwardText`, `sentText`, `SIMULATED_TEXT` and `FORWARD_TEXT` |

## What to know

- **Show `SIMULATED_TEXT` wherever somebody sees a result.** A test is no promise, and how somebody else traded is not for a public page.
- Stocks, crypto and forex have the bars of TradersPost. Those of futures come from a broker: give an `account` whose broker has them.
- The prices of stocks have splits worked in, but not dividends.
- A test reads up to 3,000,000 bars of TradersPost, which is more than 20 years of one-minute bars of a stock, and 100,000 of a broker. TradersPost answers
  2,000 of them at a time and 300 questions in a minute. So 20 years of five-minute bars are there after some seconds, and those of one-minute bars after
  four or five minutes, the first time.
- Only bars that are closed count, so a test up to today does not change with the bar that is still open.
- For futures, a strategy trades one contract unless it says how many, and needs a tenth of their value in the account. A broker asks for its own margin.
- The days are those of New York. Bars of a day or longer have no hour, and count for the day they are written with.
- The token needs the scope `read:trading`. A live run needs `stream:market` too, and `write:trading:paper` to send.

## License

[Apache 2.0](LICENSE)
