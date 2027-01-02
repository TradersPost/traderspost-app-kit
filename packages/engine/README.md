# @traderspost/engine

Runs a trading strategy on past bars, or on new ones as they come, with simulated orders and fills. Bars go in, and trades and numbers come out.
It has no dependencies, calls nothing and knows no time of its own, so it works the same in a browser, on a phone and on a server, and the same bars
always give the same result. Part of the [TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

```bash
npm install @traderspost/engine
```

It is not on npm yet. Until then take its file from the
[newest release](https://github.com/TradersPost/traderspost-app-kit/releases/latest), whose text has the whole command.

A strategy is one file:

```ts
import { defineStrategy } from '@traderspost/engine'
import { atr, cross, ema } from '@traderspost/engine/indicators'

export default defineStrategy({
    name: 'Two averages',
    inputs: {
        fast: { kind: 'number', default: 9, min: 1 },
        slow: { kind: 'number', default: 21, min: 1 },
    },
    settings: { size: { percentOfEquity: 25 } },
    start({ inputs, orders }) {
        const fast = ema(inputs.fast)
        const slow = ema(inputs.slow)
        const range = atr(14)
        const crossed = cross()

        // Called when a bar has closed.
        return bar => {
            const usual = range.next(bar)
            const went = crossed.next(
                fast.next(bar.close),
                slow.next(bar.close),
            )
            if (went === 'up') {
                orders.enter('long', { stopLoss: { points: 2 * usual } })
            } else if (went === 'down') {
                orders.close()
            }
        }
    },
})
```

```ts
import { backtest } from '@traderspost/engine'

const result = backtest(strategy, bars, {
    instrument: { symbol: 'AAPL' },
    settings: { capital: 25_000, commission: { perOrder: 1 }, slippage: 1 },
})
console.log(result.summary.net, result.summary.maxDrawdown, result.trades)
```

`bars` are `{ time, open, high, low, close, volume }`, the oldest first, with the time in milliseconds. A `ChartBar` of
[`@traderspost/accounts`](../accounts) is one. For a future, give its numbers: `{ symbol: 'NQH2027', minMove: 0.25, pointValue: 20 }`.

## What is in it

| Name                                           | What it does                                                                                                                                                     |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `defineStrategy(strategy)`                     | Gives a strategy its types                                                                                                                                       |
| `defineIndicator(indicator)`                   | Gives an indicator its types. `indicate(indicator, bars)` has its values                                                                                         |
| `backtest(strategy, bars, options)`            | Runs it over past bars                                                                                                                                           |
| `backtestInPieces(…)`                          | The same with `onProgress` and a `signal`, for a page that must not stand still                                                                                  |
| `new Run(strategy, options)`                   | The same bar by bar: `next(bar)` says what filled, and `result()` has all of it so far. `move(time, price)` is the price inside a bar that is still open         |
| `backtestTogether(strategy, members, options)` | Several symbols at the same time with the money of one account, and the result of each and of all                                                                |
| `insideOf(bars, small)`                        | Finds the smaller bars inside of each bar, for the option `inside`                                                                                               |
| `measuresOf(result)`                           | Everything there is to say about a result: Sharpe, Sortino, Calmar, SQN, alpha and beta, every drawdown, long and short, months and years                        |
| `packBars(bars)`, `unpackBars(packed)`         | Bars as columns of numbers and back, to keep them or to send them                                                                                                |
| `curveOf(result)`                              | The worth of the account at each bar as columns of numbers. With many bars that is faster than `result.equity`, which makes an object for each                   |
| `search(asked, { space, goal })`               | Tries many inputs: all of them, some at random, or `smart`, which goes on from the best ones                                                                     |
| `walkForward(asked, options)`                  | Finds inputs on some bars and tries them on the next ones, again and again                                                                                       |
| `luckOf(result)`                               | Draws the trades again a thousand times, to see how much was luck                                                                                                |
| `inspect(asked)`                               | Finds a strategy that knows the future, is another one each time, or starts too early                                                                            |
| `SETTINGS`, `INSTRUMENT`                       | What counts when nothing else is said: 100,000 to start with, no costs, one entry at a time                                                                      |
| `clockIn(timezone)`                            | The day, hour and minute of a bar in a time zone, for a strategy that trades only at some hours                                                                  |
| `bigger(minutes(60))`                          | Makes bigger bars out of small ones, and gives one only when it is over                                                                                          |
| `@traderspost/engine/indicators`               | `sma`, `ema`, `rma`, `wma`, `rsi`, `atr`, `macd`, `bollinger`, `channel`, `stochastic`, `vwap`, `cross`, `highest`, `lowest`, `change`, `deviation`, `trueRange` |

What a strategy has at hand:

| Name                               | What it does                                                                                                                            |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `orders.enter(side, order)`        | Gets in, at the market, a `limit` or a `stop`, with `takeProfit`, `stopLoss` and `trail`. It closes what is open in the other direction |
| `orders.exit(order)`               | Exits for what is open, or for the entry with the id in `entry`. Whichever comes first ends the others                                  |
| `orders.close()`                   | Gets out at the market                                                                                                                  |
| `orders.send(order)`               | Buys or sells as it says, also in a `group` of orders that cancel each other                                                            |
| `orders.cancel(id)`, `cancelAll()` | Takes back what waits. An order with the id of another one that waits takes its place                                                   |
| `position`, `equity`, `index`      | What is open, what the account is worth, and how many bars there were before                                                            |
| `past(count)`                      | An older bar. There is no way to see a later one                                                                                        |
| `plot(name, value)`                | A line for the chart, in `result.plots`                                                                                                 |

`position`, `equity`, `index`, `trades`, `open` and `waiting` change with every bar. Take the desk as a whole for them, `start(desk)`, and read `desk.position` when a bar has closed.

An exit is a price, or `{ points }` or `{ percent }` from the price the entry got.

## Your own indicators

An indicator is one file too, and is the same one on a chart and in a strategy:

```ts
// library/indicators/pullback.ts
import { defineIndicator } from '@traderspost/engine'
import { atr, ema } from '@traderspost/engine/indicators'

export default defineIndicator({
    name: 'Pullback',
    inputs: { length: { kind: 'number', default: 21, min: 1 } },
    // Or 'prices', over the candles.
    place: 'below',
    lines: { distance: { color: '#2962FF', look: 'histogram' } },
    levels: [-1, 1],
    start({ length }) {
        const average = ema(length)
        const range = atr(length)

        // What each line is when this bar has closed. NaN leaves a gap.
        return bar => ({
            distance: (bar.close - average.next(bar.close)) / range.next(bar),
        })
    },
})
```

- **In a strategy:** `const pullback = indicator.start({ length: 21 })` in its `start`, and `pullback(bar).distance` once for each bar.
- **On a chart:** `addIndicators({ pullback })` of [`@traderspost/chart`](../chart).
- **In a test:** `indicate(pullback, bars)` has the values at every bar.
- **For all of your apps:** keep them in a folder, which `library()` of [`@traderspost/vite`](../vite) gives to each.

## Better inputs, and whether to believe them

```ts
import { inspect, luckOf, search, walkForward } from '@traderspost/engine'

const asked = { strategy, bars, instrument: { symbol: 'AAPL' } }
const options = {
    space: { fast: { from: 5, to: 20, step: 1 }, slow: [20, 30, 50] },
    goal: 'sortino',
    allows: ({ fast, slow }) => fast < slow,
    fewestTrades: 30,
}
const [best] = await search(asked, options)
// Nobody knew these bars when the inputs were found.
const { result, efficiency } = await walkForward(asked, options)
```

- `nearby` is the average score of the neighbors. A good score between bad ones was found by chance.
- After trying many inputs, the best one looks better than it is. The result of `walkForward` is what to believe.
- With `workers`, a search uses several cores of the computer. What it finds is the same. See below.
- `run` of `search` runs each one in a way of your own, with `atOnce` as the number of them at a time.
- `inspect` cuts the bars off and compares. It finds most mistakes and not all of them.

### On several cores

A worker cannot be given a strategy, as that is code. It gets a file of its own that has the same ones:

```ts
// tester.worker.ts
import { work } from '@traderspost/engine'
import { averages } from './averages.ts'

work([averages])
```

```ts
import { Workers } from '@traderspost/engine'

const workers = new Workers(
    () =>
        new Worker(new URL('./tester.worker.ts', import.meta.url), {
            type: 'module',
        }),
)
await search(asked, { ...options, workers })
```

- There are as many as half of the cores, and not more than eight. `new Workers(make, { count })` takes another number. Each has the bars in memory.
- They start with the first search and keep the bars. A second search waits until the first one is over. `workers.close()` ends them.
- In Node, `Worker` and `parentPort` come from `node:worker_threads`, and the file calls `work([averages], parentPort)`.
- A strategy is found by its name. Before a search, one worker runs the first bars and has to come to the same as the page. Otherwise, and when a worker does
  not start, the search runs in the page.
- A `goal` that is a function of your own stays in the page too. Only the runs go to the workers.
- `workers.luck(result)` is `luckOf` on several cores, and `luckInPieces(result)` the same in the page without holding it up.
- Several symbols share the money of one account, so one such run is on one core. A search over them uses several.

## Rules and costs

`settings.rules` holds whatever the strategy wants: `sides`, `quantity`, `drawdown`, `dayLoss`, `ordersADay`, `losingDays` and `hours`, on the clocks of
`settings.timezone`. `settings.commission` adds up `percent`, `perUnit` and `perOrder`, with a `minimum`. `settings.holding` is what it costs in a year to
sell short and to borrow money.

## How it fills

A bar does not tell how the price moved inside of it, so every backtest has to guess. This one does it like this:

- An order that a bar gives fills from the open of the next one on. `fillAt: 'close'` fills it at the close of the same bar.
- The price goes from the open to the end of the bar that is nearer, then to the other, then to the close. With `inside` it goes through the smaller bars
  instead, and `result.detail` says for how many bars that was known.
- A limit order fills when the price touches it, at its price or a better one. In a real market, others may have been in front.
- With `beyond: 1` the price has to go one step past a limit before it fills, as others may have been in front.
- A market or a stop order gets `slippage` steps less than it met. After a gap, a stop fills at the open.
- An entry is made smaller when the account cannot pay for it, with `margin` as the part it has to have. `result.refusals` says so.
  With `shortOfMoney: 'margin call'` it is refused instead, and when the money runs out later, four times what is missing is closed.
- An exit is for what is open and for the entries that wait when it is given. So give it together with its entry: when a position turns around, or is closed and opened again at once, the new one has it from its first moment on.
  An exit without `entry` that is given while a position is open is not for a waiting entry in the other direction when its prices only make sense for the position.
- An exit of a part, as `quantity: 5` or `{ percent: 50 }` of what the entry bought, keeps that part for itself. The exits given after it get out of the rest.
- `orders.close({ now: true })` fills at the close of the same bar.
- A run ends when nothing is left.

`orders.enter` and the others say nothing back, as nothing has happened yet when they are called. Look at `position` at the next bar.

## What to know

- **A good backtest does not say that a strategy will make money.** Set a `commission` and a `slippage`, try it on a time it was not made for, and on a
  paper account before anything else.
- An indicator gives `NaN` until it has seen enough bars. Comparing with `NaN` is always false, so a strategy waits by itself.
  Give older bars too and set `from` to the day the trades start, and the indicators are ready by then.
- Keep what changes inside of `start`, not outside of the strategy: each run calls it again.
- A strategy in another language only has to become a `Strategy`: the engine does not know where one came from.

## License

[Apache 2.0](LICENSE)
