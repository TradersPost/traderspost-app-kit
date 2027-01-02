// How long a test takes, on made-up bars that are always the same: `npm run bench`, or with the address of another build of the engine,
// `npm run bench -- --engine ../other/packages/engine/dist`, to compare the two. Each number is the best of several runs.
import { existsSync } from 'node:fs'
import { availableParallelism, cpus, loadavg } from 'node:os'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import type * as Engine from '../packages/engine/src/index.ts'
import type * as Indicators from '../packages/engine/src/indicators.ts'

const { values } = parseArgs({
    options: {
        engine: { type: 'string', default: 'packages/engine/dist' },
        /** Only those with this in their name. */
        only: { type: 'string', default: '' },
    },
})
const from = resolve(values.engine)
const ending = existsSync(`${from}/index.js`) ? 'js' : 'ts'
const engine: typeof Engine = await import(`${from}/index.${ending}`)
const { atr, cross, ema, rsi, sma }: typeof Indicators = await import(
    `${from}/indicators.${ending}`
)
const { backtest, backtestInPieces, backtestTogether, defineStrategy, search } =
    engine

const DAY = 86_400_000
const YEARS = 20

/** Numbers from 0 to 1 that look random and are always the same. */
function randomFrom(seed: number): () => number {
    let state = seed

    return () => {
        state = (state * 48_271) % 2_147_483_647

        return state / 2_147_483_647
    }
}

/** Bars of so many minutes in the regular hours of a stock, or of a day. */
function barsOf(minutes: number | 'day', seed = 1): Engine.Bar[] {
    const random = randomFrom(seed)
    const cents = (value: number) => Math.round(value * 100) / 100
    const bars: Engine.Bar[] = []
    const aDay = minutes === 'day' ? 1 : 390 / minutes
    const step = minutes === 'day' ? 1 : Math.sqrt(1 / aDay)
    let price = 100
    for (let day = 0; day < YEARS * 365.25; day += 1) {
        const date = Date.UTC(2006, 0, 2) + day * DAY
        if (new Date(date).getUTCDay() % 6 === 0) {
            continue
        }
        for (let at = 0; at < aDay; at += 1) {
            const open = price
            const size = price * 0.02 * step
            const close = cents(Math.max(5, open + (random() - 0.4995) * size))
            const high = cents(Math.max(open, close) + (random() * size) / 3)
            const low = cents(
                Math.max(1, Math.min(open, close) - (random() * size) / 3),
            )
            price = close
            bars.push({
                time:
                    minutes === 'day'
                        ? date
                        : date + (14.5 * 60 + at * minutes) * 60_000,
                open,
                high,
                low,
                close,
                volume: Math.round(random() * 10_000),
            })
        }
    }

    return bars
}

/** The usual one: two averages, RSI, a stop and a target. */
const usual = defineStrategy({
    name: 'Two averages',
    inputs: {
        fast: { kind: 'number', default: 20, min: 1 },
        slow: { kind: 'number', default: 50, min: 1 },
    },
    settings: {
        size: { percentOfEquity: 25 },
        commission: { perOrder: 1 },
        slippage: 1,
    },
    start({ inputs, orders }) {
        const fast = ema(inputs.fast)
        const slow = ema(inputs.slow)
        const strength = rsi(14)
        const range = atr(14)
        const crossed = cross()

        return bar => {
            const usually = range.next(bar)
            const strong = strength.next(bar.close)
            const went = crossed.next(
                fast.next(bar.close),
                slow.next(bar.close),
            )
            if (went === 'up' && strong < 70) {
                orders.enter('long', {
                    stopLoss: { points: 2 * usually },
                    takeProfit: { points: 3 * usually },
                })
            } else if (went === 'down' && strong > 30) {
                orders.enter('short', {
                    stopLoss: { points: 2 * usually },
                    takeProfit: { points: 3 * usually },
                })
            }
        }
    },
})

/** Much work for the engine: long simple averages, a stop that follows, and limits that are given again at each bar. */
const busy = defineStrategy({
    name: 'Busy',
    settings: {
        size: { quantity: 10 },
        commission: { percent: 0.01 },
        entries: 3,
        rules: {
            dayLoss: { percent: 2 },
            hours: { from: '09:30', to: '15:55' },
        },
        timezone: 'America/New_York',
    },
    start(desk) {
        const calm = sma(200)
        const range = atr(14)

        return bar => {
            const middle = calm.next(bar.close)
            const usually = range.next(bar)
            if (bar.close > middle) {
                desk.orders.enter('long', {
                    limit: bar.close - usually,
                    trail: { by: { points: 2 * usually } },
                    bars: 5,
                })
            } else if (desk.position.side !== null) {
                desk.orders.close()
            }
        }
    },
})

const instrument = { symbol: 'TEST' }
const show = (name: string, ms: number, what = '') => {
    console.log(`${name.padEnd(54)}${ms.toFixed(1).padStart(9)} ms  ${what}`)
}

/** The best of so many runs. The first ones only warm up. */
async function best(
    name: string,
    run: () => unknown,
    {
        times = 7,
        what = () => '',
    }: { times?: number; what?: () => string } = {},
): Promise<void> {
    if (!name.includes(values.only)) {
        return
    }
    let least = Infinity
    for (let count = 0; count < times; count += 1) {
        const since = performance.now()
        await run()
        least = Math.min(least, performance.now() - since)
    }
    show(name, least, what())
}

console.log(
    `${cpus()[0]?.model}, ${availableParallelism()} cores, Node ${process.version}, load ${loadavg()[0]?.toFixed(1)}\n`,
)
const day = barsOf('day')
const five = barsOf(5)
const one = barsOf(1)
let result: Engine.Result = backtest(usual, day, { instrument })
const whole =
    (bars: Engine.Bar[], strategy: Engine.Strategy = usual) =>
    () => {
        result = backtest(strategy, bars, { instrument })

        return engine.measuresOf(result)
    }
const trades = () =>
    `${result.bars.toLocaleString('en-US')} bars, ${result.trades.length.toLocaleString('en-US')} trades`
// A page and a server are warm when a person changes an input, and the first run of a program is not.
await best('first run of the program, 1 day, with measures', whole(day), {
    times: 1,
    what: trades,
})
for (const [name, bars, times] of [
    ['1 day', day, 30],
    ['5 minutes', five, 9],
    ['1 minute', one, 5],
] as const) {
    await best(`${name}, with measures`, whole(bars), { times, what: trades })
    await best(
        `${name}, only the run`,
        () => backtest(usual, bars, { instrument }),
        { times },
    )
}
await best('5 minutes, busy, with measures', whole(five, busy), {
    times: 5,
    what: trades,
})
await best(
    '5 minutes, in pieces as on a page',
    () => backtestInPieces(usual, five, { instrument }),
    { times: 5 },
)
result = backtest(usual, five, { instrument })
await best('luck, 1,000 times', () => engine.luckOf(result), {
    times: 3,
    what: trades,
})
await best(
    'search, 100 inputs on 1 day, here',
    () =>
        search(
            { strategy: usual, bars: day, instrument },
            {
                space: {
                    fast: { from: 5, to: 23, step: 2 },
                    slow: { from: 30, to: 75, step: 5 },
                },
            },
        ),
    { times: 3 },
)
const members = Array.from({ length: 20 }, (_, index) => ({
    instrument: { symbol: `T${index}` },
    bars: barsOf('day', index + 1),
}))
await best(
    'portfolio, 20 symbols, 1 day',
    () =>
        backtestTogether(usual, members, {
            settings: { size: { percentOfEquity: 5 } },
        }),
    { times: 3, what: () => `${20 * day.length} bars` },
)
