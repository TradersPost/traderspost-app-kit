import { describe, expect, test } from 'vitest'
import { backtest, type Desk, type Settings } from '../src/index.ts'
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
const fillsOf = (result: ReturnType<typeof run>) =>
    result.fills.map(({ id, side, quantity, price, time }) => [
        id,
        side,
        quantity,
        price,
        time / 60_000,
    ])

describe('market orders', () => {
    test('fill at the open of the next bar', () => {
        const result = run(
            {
                0: ({ orders }) => orders.enter('long'),
                1: ({ orders }) => orders.close(),
            },
            [flat(100), [101, 105, 99, 104], [106, 107, 103, 104]],
        )
        expect(fillsOf(result)).toEqual([
            ['long', 'buy', 10, 101, 1],
            ['close', 'sell', 10, 106, 2],
        ])
        expect(result.trades).toMatchObject([
            { side: 'long', gross: 50, net: 50, bars: 1, best: 50, worst: -20 },
        ])
    })

    test('fill at the close of their own bar when the settings say so', () => {
        const result = run(
            { 0: ({ orders }) => orders.enter('long') },
            [[100, 103, 99, 102], flat(105)],
            { fillAt: 'close' },
        )
        expect(fillsOf(result)).toEqual([['long', 'buy', 10, 102, 0]])
        expect(result.open).toMatchObject([{ net: 30, exit: null }])
    })

    test('never fill when no bar follows', () => {
        const result = run({ 0: ({ orders }) => orders.enter('long') }, [
            flat(100),
        ])
        expect(result.fills).toEqual([])
    })

    test('turn a position around in one fill', () => {
        const result = run(
            {
                0: ({ orders }) => orders.enter('long'),
                1: ({ orders }) => orders.enter('short'),
            },
            [flat(100), flat(100), flat(110), flat(105)],
        )
        expect(fillsOf(result)).toEqual([
            ['long', 'buy', 10, 100, 1],
            ['short', 'sell', 20, 110, 2],
        ])
        expect(result.trades).toMatchObject([{ side: 'long', net: 100 }])
        expect(result.open).toMatchObject([{ side: 'short', net: 50 }])
        expect(result.summary.net).toBe(150)
    })

    test('get in the way of nothing when only a close is given', () => {
        const result = run({ 0: ({ orders }) => orders.close() }, [
            flat(100),
            flat(100),
        ])
        expect(result.fills).toEqual([])
        expect(result.refusals).toEqual([])
    })
})

describe('limit and stop entries', () => {
    test('a limit fills at its price, or better after a gap', () => {
        const enter = {
            0: ({ orders }: Desk) => orders.enter('long', { limit: 98 }),
        }
        expect(fillsOf(run(enter, [flat(100), [100, 101, 97, 99]]))).toEqual([
            ['long', 'buy', 10, 98, 1],
        ])
        expect(fillsOf(run(enter, [flat(100), [95, 96, 94, 95]]))).toEqual([
            ['long', 'buy', 10, 95, 1],
        ])
        expect(fillsOf(run(enter, [flat(100), [100, 101, 98.01, 99]]))).toEqual(
            [],
        )
    })

    test('a stop fills at its price, or worse after a gap', () => {
        const enter = {
            0: ({ orders }: Desk) => orders.enter('long', { stop: 102 }),
        }
        expect(fillsOf(run(enter, [flat(100), [100, 103, 99, 101]]))).toEqual([
            ['long', 'buy', 10, 102, 1],
        ])
        expect(fillsOf(run(enter, [flat(100), [104, 105, 103, 104]]))).toEqual([
            ['long', 'buy', 10, 104, 1],
        ])
    })

    test('a stop limit waits for the stop, then for the limit', () => {
        const enter = {
            0: ({ orders }: Desk) =>
                orders.enter('long', { stop: 102, limit: 101 }),
        }
        // 100 is better than the limit, but the stop was not met before it.
        const result = run(enter, [
            flat(100),
            [100, 101.5, 99.5, 100],
            [101.5, 103, 101.4, 102.5],
            [102.5, 102.6, 100.5, 101.5],
        ])
        expect(fillsOf(result)).toEqual([['long', 'buy', 10, 101, 3]])
    })

    test('slippage makes markets and stops worse, never a limit', () => {
        const settings = { slippage: 3 }
        const prices = [flat(100), [100, 103, 97, 100]] as Parameters<
            typeof barsOf
        >
        const priceOf = (order: { limit?: number; stop?: number }) =>
            run(
                { 0: ({ orders }) => orders.enter('long', order) },
                prices,
                settings,
            ).fills[0]?.price
        expect(priceOf({})).toBe(100.03)
        expect(priceOf({ stop: 102 })).toBe(102.03)
        expect(priceOf({ limit: 98 })).toBe(98)
    })

    test('a price that is not on a tick is put on one', () => {
        const result = backtest(
            script({
                0: ({ orders }) => orders.enter('long', { limit: 99.9 }),
            }),
            barsOf(flat(100), [100, 100, 99, 99]),
            {
                instrument: { symbol: 'NQ', minMove: 0.25, pointValue: 20 },
                settings: { size: { quantity: 1 }, margin: 0.1 },
            },
        )
        expect(result.fills[0]?.price).toBe(100)
        expect(result.summary.net).toBe(-20)
    })
})

describe('exits', () => {
    const bracket = {
        0: ({ orders }) =>
            orders.enter('long', {
                takeProfit: { points: 5 },
                stopLoss: { points: 3 },
            }),
    } satisfies Parameters<typeof script>[0]

    test('are measured from the price the entry got, and cancel each other', () => {
        const result = run(bracket, [
            flat(100),
            [102, 103, 101, 102],
            [102, 108, 101, 107],
            [107, 107, 90, 90],
        ])
        expect(fillsOf(result)).toEqual([
            ['long', 'buy', 10, 102, 1],
            ['long exit', 'sell', 10, 107, 2],
        ])
    })

    test('work in the bar of the entry already', () => {
        expect(fillsOf(run(bracket, [flat(100), [100, 101, 96, 98]]))).toEqual([
            ['long', 'buy', 10, 100, 1],
            ['long exit', 'sell', 10, 97, 1],
        ])
    })

    test('the way through a bar goes to the nearer end first', () => {
        const priceOf = (bar: [number, number, number, number]) =>
            run(bracket, [flat(100), flat(100), bar]).trades[0]?.exit?.price
        expect(priceOf([100, 105, 90, 100])).toBe(105)
        expect(priceOf([100, 110, 97, 100])).toBe(97)
        // Both as far: the low comes first.
        expect(priceOf([100, 106, 94, 100])).toBe(97)
    })

    test('a gap over the stop fills at the open', () => {
        const result = run(bracket, [flat(100), flat(100), flat(90)])
        expect(result.trades).toMatchObject([
            { exit: { price: 90 }, net: -100 },
        ])
    })

    test('of a short are the other way around', () => {
        const result = run(
            {
                0: ({ orders }) =>
                    orders.enter('short', {
                        takeProfit: { percent: 5 },
                        stopLoss: { percent: 3 },
                    }),
            },
            [flat(100), flat(100), [100, 101, 94, 96]],
        )
        expect(result.trades).toMatchObject([
            { side: 'short', exit: { price: 95 }, net: 50 },
        ])
    })

    test('a trailing stop follows the best price inside of a bar', () => {
        const result = run(
            {
                0: ({ orders }) =>
                    orders.enter('long', { trail: { by: { points: 2 } } }),
            },
            // Low first, then up to 110, then down through 108.
            [flat(100), flat(100), [100, 110, 99, 105]],
        )
        expect(result.trades[0]?.exit?.price).toBe(108)
    })

    test('a trailing stop that starts later does nothing before', () => {
        const result = run(
            {
                0: ({ orders }) =>
                    orders.enter('long', {
                        trail: { by: { points: 2 }, after: { points: 5 } },
                    }),
            },
            [
                flat(100),
                flat(100),
                [100, 104, 90, 104],
                [104, 106, 103.9, 105],
                [105, 105, 103, 103],
            ],
        )
        expect(result.trades[0]?.exit).toMatchObject({
            price: 104,
            time: 4 * 60_000,
        })
    })

    test('a trailing stop that is given again at each bar keeps its best price', () => {
        const trail = ({
            orders,
        }: {
            orders: import('../src/index.ts').Orders
        }) => orders.exit({ trail: { by: { points: 5 } } })
        const result = run(
            {
                0: ({ orders }) => orders.enter('long'),
                1: trail,
                2: trail,
                3: trail,
            },
            [flat(100), flat(100), flat(110), flat(106), flat(104)],
        )
        expect(result.trades[0]?.exit?.price).toBe(104)
    })

    test('part of a position, and the rest later', () => {
        const result = run(
            {
                0: ({ orders }) => orders.enter('long'),
                1: ({ orders }) => {
                    orders.exit({ id: 'half', quantity: 5, takeProfit: 105 })
                    orders.exit({ id: 'rest', takeProfit: 110 })
                },
            },
            [flat(100), flat(100), [100, 112, 100, 111]],
        )
        expect(
            result.trades.map(({ quantity, net }) => [quantity, net]),
        ).toEqual([
            [5, 25],
            [5, 50],
        ])
    })

    test('do not stay for the next position', () => {
        const result = run(
            {
                0: ({ orders }) => orders.enter('long'),
                1: ({ orders }) => orders.exit({ stopLoss: 95 }),
                2: ({ orders }) => orders.close(),
                3: ({ orders }) => orders.enter('long'),
            },
            [flat(100), flat(100), flat(100), flat(100), flat(94), flat(93)],
        )
        expect(result.trades).toHaveLength(1)
        expect(result.open).toHaveLength(1)
    })

    test('without anything to exit say so', () => {
        const result = run(
            { 0: ({ orders }) => orders.exit({ stopLoss: 95 }) },
            [flat(100), flat(100)],
        )
        expect(result.refusals).toMatchObject([{ reason: 'nothing to exit' }])
    })
})

describe('more than one entry', () => {
    const twice = {
        0: ({ orders }) => orders.enter('long', { id: 'one' }),
        1: ({ orders }) => orders.enter('long', { id: 'two' }),
        2: ({ orders }) => orders.close({ entry: 'two' }),
    } satisfies Parameters<typeof script>[0]
    const prices: Parameters<typeof barsOf> = [
        flat(100),
        flat(100),
        flat(110),
        flat(120),
    ]

    test('is refused by default', () => {
        const result = run(twice, prices)
        expect(result.fills).toHaveLength(1)
        expect(result.refusals).toMatchObject([
            { id: 'two', reason: 'too many entries' },
        ])
    })

    test('closes the oldest first, or the entry that is meant', () => {
        const madeWith = (closes: Settings['closes']) =>
            run(twice, prices, { entries: 2, closes }).trades.map(
                ({ entry, net }) => [entry.id, net],
            )
        expect(madeWith('oldest first')).toEqual([['one', 200]])
        expect(madeWith('its entry')).toEqual([['two', 100]])
    })
})

describe('money', () => {
    test('the size comes from the cash, the equity or a number', () => {
        const quantityOf = (size: Settings['size']) =>
            run(
                { 0: ({ orders }) => orders.enter('long') },
                [flat(30), flat(30)],
                {
                    size,
                },
            ).fills[0]?.quantity
        expect(quantityOf({ quantity: 7 })).toBe(7)
        expect(quantityOf({ cash: 1000 })).toBe(33)
        expect(quantityOf({ percentOfEquity: 50 })).toBe(166)
    })

    test('an entry gets no more than the account can pay', () => {
        const result = run(
            { 0: ({ orders }) => orders.enter('long') },
            [flat(100), flat(100)],
            { size: { quantity: 150 } },
        )
        expect(result.fills).toMatchObject([{ quantity: 100 }])
        expect(result.refusals).toMatchObject([{ reason: 'not enough money' }])
    })

    test.each([
        [{ percent: 0.1 }, 2.1],
        [{ perUnit: 0.01 }, 0.2],
        [{ perOrder: 1 }, 2],
    ])('the commission %j is taken at both ends', (commission, fees) => {
        const result = run(
            {
                0: ({ orders }) => orders.enter('long'),
                1: ({ orders }) => orders.close(),
            },
            [flat(100), flat(100), flat(110)],
            { commission },
        )
        expect(result.trades).toMatchObject([
            { gross: 100, fees, net: 100 - fees },
        ])
        expect(result.equity.at(-1)?.equity).toBe(10_100 - fees)
    })

    test('an account without money stops', () => {
        const result = run(
            {
                0: ({ orders }) => orders.enter('short'),
                2: ({ orders }) => orders.enter('long'),
            },
            [flat(100), flat(100), flat(250), flat(100), flat(100)],
            { size: { quantity: 100 } },
        )
        expect(result.isBroke).toBe(true)
        expect(result.fills).toHaveLength(2)
        expect(result.equity.at(-1)?.equity).toBe(-5000)
    })
})

describe('plain orders', () => {
    const inGroup = (onFill: 'cancel' | 'reduce') =>
        run(
            {
                0: ({ orders }) => orders.enter('long'),
                1: ({ orders }) => {
                    const group = { name: 'out', onFill }
                    orders.send({
                        id: 'profit',
                        side: 'sell',
                        quantity: 4,
                        limit: 105,
                        group,
                    })
                    orders.send({
                        id: 'loss',
                        side: 'sell',
                        quantity: 10,
                        stop: 95,
                        group,
                    })
                },
            },
            [flat(100), flat(100), [100, 106, 100, 104], flat(94)],
        )

    test('of a group cancel each other', () => {
        expect(inGroup('cancel').fills.map(({ id }) => id)).toEqual([
            'long',
            'profit',
        ])
    })

    test('of a group make each other smaller', () => {
        expect(inGroup('reduce').fills.at(-1)).toMatchObject({
            id: 'loss',
            quantity: 6,
        })
    })

    test('go through zero into the other direction', () => {
        const result = run(
            {
                0: ({ orders }) => orders.enter('long'),
                1: ({ orders }) => orders.send({ side: 'sell', quantity: 15 }),
            },
            [flat(100), flat(100), flat(100)],
        )
        expect(result.open).toMatchObject([{ side: 'short', quantity: 5 }])
    })

    test('can be canceled', () => {
        const result = run(
            {
                0: ({ orders }) => {
                    orders.enter('long', { id: 'a', limit: 90 })
                    orders.enter('long', { id: 'b', limit: 90 })
                    orders.cancel('a')
                },
                1: ({ orders }) => orders.cancelAll(),
            },
            [flat(100), flat(100), flat(80)],
        )
        expect(result.fills).toEqual([])
    })
})
