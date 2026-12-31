import { describe, expect, test } from 'vitest'
import { type Bar, backtest, insideOf, type Settings } from '../src/index.ts'
import { barsOf, flat, script } from './bars.ts'

const HOUR = 3_600_000
const run = (
    steps: Parameters<typeof script>[0],
    bars: Bar[],
    settings: Partial<Settings> = {},
    options: { inside?: (bar: Bar) => readonly Bar[] } = {},
) =>
    backtest(script(steps), bars, {
        instrument: { symbol: 'TEST' },
        settings: { capital: 10_000, size: { quantity: 10 }, ...settings },
        ...options,
    })
const fillsOf = (result: ReturnType<typeof run>) =>
    result.fills.map(({ id, side, price }) => [id, side, price])
/** Bars of an hour each, from a moment on. */
const hourly = (from: string, prices: number[]): Bar[] =>
    barsOf(...prices.map(flat)).map((bar, index) => ({
        ...bar,
        time: Date.parse(from) + index * HOUR,
    }))

describe('small bars inside of a big one', () => {
    const bars = barsOf(flat(100), [100, 106, 94, 100])
    const enter = {
        0: ({ orders }: Parameters<Parameters<typeof script>[0][0] & {}>[0]) =>
            orders.enter('long', { stopLoss: 95, takeProfit: 105 }),
    }
    const small = [
        { time: 60_000, open: 100, high: 106, low: 100, close: 105 },
        { time: 90_000, open: 104, high: 104, low: 94, close: 100 },
    ]

    test('say which end the price went to first', () => {
        const guessed = run(enter, bars)
        expect(fillsOf(guessed).at(-1)).toEqual(['long exit', 'sell', 95])
        expect(guessed.detail).toBe(0)
        const known = run(enter, bars, {}, { inside: insideOf(bars, small) })
        expect(fillsOf(known).at(-1)).toEqual(['long exit', 'sell', 105])
        expect(known.detail).toBe(0.5)
    })

    test('belong to the bar they are in', () => {
        const [flatBar] = barsOf(flat(1)) as [Bar]
        const inside = insideOf(bars, [{ ...flatBar, time: 1 }, ...small])
        expect(bars.map(bar => inside(bar).length)).toEqual([1, 2])
    })
})

test('a limit can need more than a touch', () => {
    const enter = {
        0: ({ orders }: { orders: import('../src/index.ts').Orders }) =>
            orders.enter('long', { limit: 98 }),
    }
    const bars = barsOf(flat(100), [100, 101, 98, 100], [100, 101, 97.9, 100])
    expect(run(enter, bars).fills[0]?.time).toBe(60_000)
    expect(run(enter, bars, { beyond: 1 }).fills).toMatchObject([
        { time: 120_000, price: 98 },
    ])
})

test('an order waits for as many bars as it says', () => {
    const bars = barsOf(flat(100), flat(100), flat(100), flat(90))
    const waits = (count: number) =>
        run(
            {
                0: ({ orders }) =>
                    orders.enter('long', { limit: 95, bars: count }),
            },
            bars,
        ).fills.length
    expect([waits(2), waits(3)]).toEqual([0, 1])
})

test('the parts of a commission are added up', () => {
    const feeOf = (commission: Settings['commission']) =>
        run(
            { 0: ({ orders }) => orders.enter('long') },
            barsOf(flat(100), flat(100)),
            {
                commission,
            },
        ).fills[0]?.fee
    expect(feeOf({ percent: 0.1, perUnit: 0.01, perOrder: 1 })).toBe(2.1)
    expect(feeOf({ perUnit: 0.005, minimum: 1 })).toBe(1)
})

test('what is borrowed costs something each day', () => {
    const bars = barsOf(flat(100), flat(100), flat(100)).map((bar, index) => ({
        ...bar,
        time: index * 365 * 24 * HOUR,
    }))
    const costOf = (side: 'long' | 'short', quantity: number) =>
        run(
            { 0: ({ orders }) => orders.enter(side, { size: { quantity } }) },
            bars,
            { holding: { short: 5, margin: 10 }, margin: 0.5 },
        ).open[0]?.fees
    expect(costOf('short', 10)).toBe(50)
    expect(costOf('long', 50)).toBe(0)
    // 15,000 with 10,000 in the account.
    expect(costOf('long', 150)).toBe(500)
})

describe('rules', () => {
    test('one side only gets out in the other direction', () => {
        const result = run(
            {
                0: ({ orders }) => orders.enter('short'),
                1: ({ orders }) => orders.enter('long'),
                2: ({ orders }) => orders.enter('short'),
            },
            barsOf(flat(100), flat(100), flat(100), flat(101)),
            { rules: { sides: 'long' } },
        )
        expect(fillsOf(result)).toEqual([
            ['long', 'buy', 100],
            ['short', 'sell', 101],
        ])
        expect(result.refusals).toMatchObject([{ reason: 'against the rules' }])
    })

    test('no more than a quantity', () => {
        const result = run(
            { 0: ({ orders }) => orders.enter('long') },
            barsOf(flat(100), flat(100)),
            { rules: { quantity: 4 } },
        )
        expect(result.open).toMatchObject([{ quantity: 4 }])
    })

    test('a drawdown ends the run at the price where it is reached', () => {
        const result = run(
            {
                0: ({ orders }) => orders.enter('long'),
                2: ({ orders }) => orders.enter('long'),
            },
            barsOf(flat(100), [100, 110, 80, 80], flat(80), flat(80)),
            { rules: { drawdown: { cash: 200 } } },
        )
        // The low is as near as the high here, so the price goes there first.
        expect(fillsOf(result)).toEqual([
            ['long', 'buy', 100],
            ['drawdown', 'sell', 90],
        ])
        expect(result.summary.maxDrawdown).toBe(200)
    })

    test('a loss of the day ends that day', () => {
        const enter = ({
            orders,
        }: {
            orders: import('../src/index.ts').Orders
        }) => orders.enter('long')
        const result = run(
            { 0: enter, 2: enter, 5: enter },
            hourly('2026-03-02T20:00:00Z', [100, 100, 89, 89, 89, 89, 90]),
            { rules: { dayLoss: { cash: 100 } } },
        )
        expect(fillsOf(result)).toEqual([
            ['long', 'buy', 100],
            ['loss of the day', 'sell', 89],
            ['long', 'buy', 90],
        ])
    })

    test('so many orders a day, and so many losing days', () => {
        const always = (settings: Partial<Settings>, prices: number[]) =>
            backtest(
                {
                    name: 'Always',
                    start:
                        ({ orders }) =>
                        () =>
                            orders.enter('long'),
                },
                hourly('2026-03-02T00:00:00Z', prices),
                { instrument: { symbol: 'TEST' }, settings },
            )
        const falling = Array.from({ length: 96 }, (_, index) => 200 - index)
        const { fills } = always({ rules: { ordersADay: 1 } }, falling)
        expect(fills.map(({ id }) => id)).toEqual(
            Array(4).fill(['long', 'orders of the day']).flat(),
        )
        const lost = always({ rules: { losingDays: 2 } }, falling)
        expect(lost.fills).toMatchObject([
            { id: 'long' },
            { id: 'losing days', time: Date.parse('2026-03-04T00:00:00Z') },
        ])
    })

    test('only during some hours, on the clocks of a time zone', () => {
        const result = backtest(
            {
                name: 'Always',
                start:
                    ({ orders }) =>
                    () =>
                        orders.enter('long'),
            },
            // From 8 in the morning in New York.
            hourly('2026-03-02T13:00:00Z', Array(12).fill(100)),
            {
                instrument: { symbol: 'TEST' },
                settings: {
                    timezone: 'America/New_York',
                    rules: { hours: { from: '09:30', to: '15:30' } },
                },
            },
        )
        expect(
            result.fills.map(({ id, time }) => [
                id,
                new Date(time).getUTCHours() - 5,
            ]),
        ).toEqual([
            ['long', 11],
            ['end of the day', 16],
        ])
    })

    test('a loss that is already there keeps the next entry out', () => {
        const result = run(
            {
                0: ({ orders }) => orders.enter('long', { stopLoss: 99 }),
                // The stop filled far below, at the open.
                2: ({ orders }) => orders.enter('long'),
            },
            barsOf(flat(100), flat(100), flat(80), flat(80), flat(80)),
            { rules: { dayLoss: { cash: 150 } } },
        )
        expect(fillsOf(result)).toEqual([
            ['long', 'buy', 100],
            ['loss of the day', 'sell', 80],
        ])
        expect(result.refusals).toMatchObject([{ reason: 'against the rules' }])
    })
})
