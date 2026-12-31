import { describe, expect, test } from 'vitest'
import { backtest, type Settings } from '../src/index.ts'
import { barsOf, flat, script } from './bars.ts'

const run = (
    steps: Parameters<typeof script>[0],
    prices: Parameters<typeof barsOf>,
    settings: Partial<Settings> = {},
) =>
    backtest(script(steps), barsOf(...prices), {
        instrument: { symbol: 'TEST' },
        settings: { capital: 10_000, size: { quantity: 10 }, ...settings },
    })
const fillsOf = ({ fills }: ReturnType<typeof run>) =>
    fills.map(({ id, side, quantity, price }) => [id, side, quantity, price])

describe('exits of a part', () => {
    test('are a percentage of what the entry bought, and the next one gets out of the rest', () => {
        const result = run(
            {
                0: ({ orders }) => {
                    orders.enter('long', { size: { quantity: 11 } })
                    orders.exit({
                        id: 'first',
                        entry: 'long',
                        quantity: { percent: 50 },
                        takeProfit: 105,
                        stopLoss: 95,
                    })
                    orders.exit({
                        id: 'second',
                        entry: 'long',
                        takeProfit: 110,
                        stopLoss: 95,
                    })
                },
            },
            [flat(100), [100, 106, 100, 106], [106, 111, 105, 110]],
        )
        expect(fillsOf(result)).toEqual([
            ['long', 'buy', 11, 100],
            ['first', 'sell', 5, 105],
            ['second', 'sell', 6, 110],
        ])
    })

    test('keep their part when a younger one comes first', () => {
        const result = run(
            {
                0: ({ orders }) => {
                    orders.enter('long')
                    orders.exit({
                        id: 'far',
                        entry: 'long',
                        quantity: 4,
                        takeProfit: 120,
                    })
                    orders.exit({ id: 'near', entry: 'long', takeProfit: 105 })
                },
            },
            [flat(100), [100, 106, 100, 106]],
        )
        expect(fillsOf(result).at(-1)).toEqual(['near', 'sell', 6, 105])
        expect(result.open).toMatchObject([{ quantity: 4 }])
    })
})

test('closes at the close of the bar when it is told to do it now', () => {
    const result = run(
        {
            0: ({ orders }) => orders.enter('long'),
            1: ({ orders }) => orders.close({ now: true }),
        },
        [flat(100), [100, 104, 99, 103], flat(110)],
    )
    expect(fillsOf(result).at(-1)).toEqual(['close', 'sell', 10, 103])
})

test('entries of a group cancel each other', () => {
    const group = { name: 'breakout', onFill: 'cancel' } as const
    const result = run(
        {
            0: ({ orders }) => {
                orders.enter('long', { stop: 105, group })
                orders.enter('short', { stop: 95, group })
            },
        },
        [flat(100), [100, 106, 99, 104], [104, 104, 90, 91]],
    )
    expect(fillsOf(result)).toEqual([['long', 'buy', 10, 105]])
})

test('a strategy sees its trades and what waits', () => {
    const seen: unknown[] = []
    const look = ({ trades, open, waiting }: Parameters<Step>[0]) =>
        seen.push([trades.length, open.length, waiting])
    type Step = NonNullable<Parameters<typeof script>[0][number]>
    run(
        {
            0: desk => {
                desk.orders.enter('long')
                look(desk)
            },
            1: desk => {
                desk.orders.close()
                look(desk)
            },
            2: look,
        },
        [flat(100), flat(101), flat(102)],
    )
    expect(seen).toEqual([
        [0, 0, ['long']],
        [0, 1, ['close']],
        [1, 0, []],
    ])
})

describe('a margin call', () => {
    const settings = { shortOfMoney: 'margin call' } as const

    test('refuses an entry the account cannot pay for', () => {
        const result = run(
            {
                0: ({ orders }) =>
                    orders.enter('long', { size: { quantity: 101 } }),
            },
            [flat(100), flat(100)],
            settings,
        )
        expect(result.fills).toEqual([])
        expect(result.refusals).toMatchObject([{ reason: 'not enough money' }])
    })

    test('closes four times what is missing', () => {
        // 100 sold at 100 with 10,000: at 104 the position is 10,400 and the account 9,600, so 7 shares are missing.
        const result = run(
            {
                0: ({ orders }) =>
                    orders.enter('short', { size: { quantity: 100 } }),
            },
            [flat(100), flat(100), flat(104)],
            settings,
        )
        expect(fillsOf(result)).toEqual([
            ['short', 'sell', 100, 100],
            ['margin call', 'buy', 28, 104],
        ])
    })

    test('does not come when nothing is missing', () => {
        const result = run(
            {
                0: ({ orders }) =>
                    orders.enter('long', { size: { quantity: 100 } }),
            },
            [flat(100), flat(100), flat(50)],
            settings,
        )
        expect(result.fills).toHaveLength(1)
    })
})
