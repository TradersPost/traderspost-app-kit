// Strategies that do whatever comes to their mind, always the same for the same number, and everything that came out of them as one short text. An engine
// that is faster has to give the same texts: they were made before it was.
import { createHash } from 'node:crypto'
import type * as Engine from '../src/index.ts'
import type * as Indicators from '../src/indicators.ts'

type Random = () => number

function randomFrom(seed: number): Random {
    let state = (seed * 7_919 + 13) % 2_147_483_647

    return () => {
        state = (state * 48_271) % 2_147_483_647

        return state / 2_147_483_647
    }
}

const pick = <Value>(random: Random, ...values: Value[]): Value =>
    values[Math.floor(random() * values.length)] as Value
/** Only now and then. */
const maybe = <Value extends object>(
    random: Random,
    part: number,
    value: () => Value,
): Value | Record<string, never> => (random() < part ? value() : {})

interface Market {
    price: number
    tick: number
    instrument: Partial<Engine.Instrument>
}

/** What is traded: a stock, a future, a coin and a pair of currencies. */
const MARKETS: Market[] = [
    { price: 100, tick: 0.01, instrument: {} },
    {
        price: 18_000,
        tick: 0.25,
        instrument: { minMove: 0.25, pointValue: 20 },
    },
    { price: 43_000, tick: 0.01, instrument: { quantityStep: 0.000001 } },
    {
        price: 1.08,
        tick: 0.00001,
        instrument: { minMove: 0.00001, quantityStep: 1 },
    },
]

function barsOf(
    random: Random,
    { price, tick }: Market,
    step: number,
): Engine.Bar[] {
    const rounded = (value: number) =>
        Number((Math.round(value / tick) * tick).toFixed(5))
    const wild = pick(random, 0.004, 0.02, 0.05)
    let time = Date.UTC(2024, pick(random, 1, 9), 3, 14, 30)
    let last = price

    return Array.from({ length: 400 }, () => {
        // Now and then the market opens somewhere else, or was closed for a while.
        const open =
            random() < 0.05
                ? rounded(last * (1 + (random() - 0.5) * wild))
                : last
        const close = rounded(open * (1 + (random() - 0.5) * wild))
        const most = (wild * price) / 3
        const bar = {
            time,
            open,
            high: rounded(Math.max(open, close) + random() * most),
            low: rounded(
                Math.max(price / 10, Math.min(open, close) - random() * most),
            ),
            close,
            volume: Math.round(random() * 1_000),
        }
        last = close
        time += random() < 0.03 ? step * 20 : step

        return bar
    })
}

function settingsOf(random: Random): Partial<Engine.Settings> {
    return {
        capital: pick(random, 1_000, 25_000, 100_000, 33_333.33),
        size: pick<Engine.Size>(
            random,
            { quantity: 7 },
            { quantity: 0.35 },
            { cash: 5_000 },
            { percentOfEquity: 50 },
            { percentOfEquity: 250 },
        ),
        commission: pick<Engine.Commission>(
            random,
            {},
            { percent: 0.05 },
            { perOrder: 1 },
            { perUnit: 0.005, minimum: 1 },
        ),
        slippage: pick(random, 0, 1, 3),
        beyond: pick(random, 0, 0, 1),
        holding: pick(
            random,
            { short: 0, margin: 0 },
            { short: 0, margin: 0 },
            { short: 4, margin: 7 },
        ),
        entries: pick(random, 1, 1, 2, 4),
        margin: pick(random, 1, 0.5, 0.1, 0),
        shortOfMoney: pick(random, 'smaller', 'smaller', 'margin call'),
        fillAt: pick(random, 'next open', 'next open', 'close'),
        closes: pick(random, 'oldest first', 'its entry'),
        timezone: pick(random, 'America/New_York', 'UTC', 'Europe/Berlin'),
        rules: {
            ...maybe(random, 0.1, () => ({
                sides: pick(random, 'long' as const, 'short' as const),
            })),
            ...maybe(random, 0.1, () => ({ quantity: 50 })),
            ...maybe(random, 0.1, () => ({ drawdown: { percent: 20 } })),
            ...maybe(random, 0.15, () => ({ dayLoss: { percent: 2 } })),
            ...maybe(random, 0.1, () => ({ ordersADay: 2 })),
            ...maybe(random, 0.1, () => ({ losingDays: 4 })),
            ...maybe(random, 0.2, () => ({
                hours: { from: '09:30', to: '15:55' },
            })),
        },
    }
}

/** What one strategy made, with each part of the engine that says something about it. */
export function referenceOf(
    seed: number,
    {
        backtest,
        backtestTogether,
        clockIn,
        insideOf,
        luckOf,
        measuresOf,
        Run,
    }: typeof Engine,
    indicators: typeof Indicators,
): string {
    const random = randomFrom(seed)
    const market = pick(random, ...MARKETS)
    const step = pick(random, 60_000, 300_000, 3_600_000, 86_400_000)
    const bars = barsOf(random, market, step)
    const strategy: Engine.Strategy = {
        name: `Whatever ${seed}`,
        inputs: { length: { kind: 'number', default: 5, min: 1 } },
        start: desk => wander(desk, seed, clockIn, indicators),
    }
    const options = {
        instrument: { symbol: 'TEST', ...market.instrument },
        settings: settingsOf(random),
        ...maybe(random, 0.3, () => ({ from: bars[100]?.time ?? 0 })),
        isClosedAtEnd: random() < 0.3,
    }
    const result = backtest(strategy, bars, options)
    // The same once more, each bar in the steps of a live one.
    const run = new Run(strategy, options)
    const steps = bars.map(bar => [
        run.move(bar.time, bar.open),
        run.move(bar.time, bar.high),
        run.move(bar.time, bar.low),
        run.next(bar),
        run.position,
    ])
    const small = bars.flatMap(({ time, open, high, low, close }) => [
        { time, open, high, low: Math.min(open, close), close: high },
        { time: time + step / 2, open: high, high, low, close },
    ])
    const all = {
        result,
        measures: measuresOf(result, { riskFree: 2 }),
        luck: [
            luckOf(result, { runs: 20 }),
            luckOf(result, { runs: 20, draw: 'order', missed: 0.1 }),
        ],
        steps,
        fine: backtest(strategy, bars, {
            ...options,
            inside: insideOf(bars, small),
        }),
        together: backtestTogether(
            strategy,
            [0, 1, 2].map(index => ({
                instrument: { ...options.instrument, symbol: `T${index}` },
                bars: bars.filter((_, at) => (at + index) % 4 !== 0),
                inputs: { length: 3 + index },
            })),
            { settings: options.settings },
        ),
    }

    return createHash('sha256')
        .update(JSON.stringify(all))
        .digest('hex')
        .slice(0, 12)
}

function wander(
    desk: Engine.Desk,
    seed: number,
    clockIn: typeof Engine.clockIn,
    make: typeof Indicators,
): (bar: Engine.Bar) => void {
    const random = randomFrom(seed + 1_000)
    const length = Number(desk.inputs.length)
    const clock = clockIn('America/New_York')
    const range = make.atr(length)
    const lines = {
        sma: make.sma(3 * length),
        ema: make.ema(length),
        wma: make.wma(length),
        rsi: make.rsi(length),
        deviation: make.deviation(length),
        highest: make.highest(length),
        lowest: make.lowest(length),
        change: make.change(length),
    }
    const band = make.bollinger(length + 3)
    const place = make.stochastic(length)
    const average = make.vwap()
    const exitsOf = (bar: Engine.Bar, side: number, usual: number) => ({
        ...maybe(random, 0.5, () => ({
            takeProfit: pick<Engine.Level>(
                random,
                bar.close + side * usual * (1 + random()),
                { points: usual * 2 },
                { percent: 1.5 },
            ),
        })),
        ...maybe(random, 0.5, () => ({
            stopLoss: pick<Engine.Level>(
                random,
                bar.close - side * usual * (1 + random()),
                { points: usual },
                { percent: 1 },
            ),
        })),
        ...maybe(random, 0.25, () => ({
            trail: {
                by: { points: usual * (1 + random()) },
                ...maybe(random, 0.4, () => ({ after: { points: usual } })),
            },
        })),
    })

    return bar => {
        const usual = range.next(bar) || bar.close * 0.01
        for (const [name, line] of Object.entries(lines)) {
            desk.plot(name, line.next(bar.close))
        }
        const { day, hour, minute, weekday } = clock(bar.time)
        desk.plot('clock', Date.parse(day) + hour * 100 + minute + weekday)
        desk.plot('band', band.next(bar.close).upper)
        desk.plot('place', place.next(bar))
        desk.plot('average', average.next(bar, hour === 9))
        desk.plot('equity', desk.equity + desk.position.profit)
        desk.plot('open', desk.open[0]?.best ?? 0)
        if (random() > 0.25) {
            return
        }
        const { orders } = desk
        const side = random() < 0.5 ? 'long' : 'short'
        const up = side === 'long' ? 1 : -1
        const group = {
            name: 'group',
            onFill: pick(random, 'cancel', 'reduce'),
        }
        const what = random()
        if (what < 0.6) {
            orders.enter(side, {
                ...exitsOf(bar, up, usual),
                ...maybe(random, 0.5, () => ({
                    id: pick(random, 'one', 'two'),
                })),
                ...maybe(random, 0.4, () => ({
                    limit: bar.close - up * usual * random(),
                })),
                ...maybe(random, 0.2, () => ({
                    stop: bar.close + up * usual * random(),
                })),
                ...maybe(random, 0.3, () => ({ bars: 3 })),
                ...maybe(random, 0.2, () => ({ group })),
            } as Engine.EntryOrder)
        } else if (what < 0.75) {
            orders.exit({
                ...exitsOf(bar, up, usual),
                ...maybe(random, 0.5, () => ({
                    entry: pick(random, 'one', 'two', 'long'),
                })),
                ...maybe(random, 0.4, () => ({ quantity: { percent: 50 } })),
            } as Engine.ExitOrder)
        } else if (what < 0.85) {
            orders.send({
                side: pick(random, 'buy', 'sell'),
                quantity: pick(random, 1, 5, 0.5),
                ...maybe(random, 0.6, () => ({
                    limit: bar.close + (random() - 0.5) * usual,
                })),
                ...maybe(random, 0.4, () => ({ group })),
            } as Engine.PlainOrder)
        } else if (what < 0.95) {
            orders.close({ now: random() < 0.3 })
        } else {
            orders.cancel(pick(random, 'one', 'long', 'one exit'))
        }
    }
}
