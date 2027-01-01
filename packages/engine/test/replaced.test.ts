// An exit that is given together with an entry is for that entry, also while another position is still open.
import { describe, expect, test } from 'vitest'
import {
    type Bar,
    backtest,
    type Desk,
    defineStrategy,
    type Settings,
    type Side,
} from '../src/index.ts'
import { barsOf, flat, script, walk } from './bars.ts'

const run = (
    bars: Bar[],
    onBar: (desk: Desk, bar: Bar) => void,
    settings: Partial<Settings> = {},
) =>
    backtest(
        defineStrategy({
            name: 'Turns around',
            start: desk => bar => onBar(desk as unknown as Desk, bar),
        }),
        bars,
        {
            instrument: { symbol: 'TEST' },
            settings: {
                capital: 1_000_000,
                size: { quantity: 10 },
                ...settings,
            },
        },
    )
/** What was traded, whatever it is called. */
const tradesOf = ({ trades, open }: ReturnType<typeof run>) =>
    [...trades, ...open].map(({ side, quantity, entry, exit }) => [
        side,
        quantity,
        entry.time,
        entry.price,
        exit?.time,
        exit?.price,
    ])

interface Names {
    entry: (side: Side, index: number) => string
    exit: (side: Side, index: number) => string
    /** What the exit says it is for. */
    of: (side: Side, index: number) => string | undefined
}
/** Each entry has a name of its own, so nothing of an older one can be meant. */
const OWN: Names = {
    entry: (side, index) => `${side} ${index}`,
    exit: (side, index) => `exit ${side} ${index}`,
    of: (side, index) => `${side} ${index}`,
}
const ONE_NAME: Names = {
    entry: () => 'in',
    exit: () => 'out',
    of: () => 'in',
}
const NO_NAME: Names = {
    entry: side => side,
    exit: () => 'out',
    of: () => undefined,
}
const SETTINGS: [string, Partial<Settings>][] = [
    ['plain', {}],
    ['with costs', { slippage: 2, commission: { perUnit: 0.01 } }],
    ['at the close', { fillAt: 'close' }],
    ['the oldest first', { closes: 'oldest first' }],
]
const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1)

describe('a position that turns around keeps the exits it was given', () => {
    const KINDS: Record<string, (close: number, sign: number) => object> = {
        prices: (close, sign) => ({
            stopLoss: close - 2 * sign,
            takeProfit: close + 3 * sign,
        }),
        distances: () => ({
            stopLoss: { points: 2 },
            takeProfit: { percent: 3 },
        }),
        'only a stop': (close, sign) => ({ stopLoss: close - 2 * sign }),
        'behind the price': () => ({ trail: { by: { points: 1.5 } } }),
        'behind the price, from a gain on': () => ({
            trail: { by: { points: 1 }, after: { points: 1 } },
        }),
    }
    const turning =
        (names: Names, exitOf: (close: number, sign: number) => object) =>
        (desk: Desk, { close, volume }: Bar) => {
            const side = (volume ?? 0) % 9 === 0 ? 'long' : 'short'
            if ((volume ?? 0) % 9 > 1 || desk.position.side === side) {
                return
            }
            const { index, orders } = desk
            orders.enter(side, { id: names.entry(side, index) })
            orders.exit({
                id: names.exit(side, index),
                entry: names.of(side, index),
                ...exitOf(close, side === 'long' ? 1 : -1),
            } as Parameters<typeof orders.exit>[0])
        }

    for (const [setting, settings] of SETTINGS) {
        test.each(Object.entries(KINDS))(`${setting}: %s`, (_, exitOf) => {
            let count = 0
            for (const seed of SEEDS) {
                const bars = walk(400, seed)
                const own = tradesOf(run(bars, turning(OWN, exitOf), settings))
                for (const names of [ONE_NAME, NO_NAME]) {
                    expect(
                        tradesOf(run(bars, turning(names, exitOf), settings)),
                    ).toEqual(own)
                }
                count += own.length
            }
            expect(count).toBeGreaterThan(1000)
        })
    }
})

test('several entries at once, each with exits of its parts, and one that cancels another', () => {
    const turning =
        (isOwn: boolean) =>
        (desk: Desk, { close, volume }: Bar) => {
            const side = (volume ?? 0) % 9 === 0 ? 'long' : 'short'
            if ((volume ?? 0) % 9 > 1 || desk.position.side === side) {
                return
            }
            const { index, orders } = desk
            const sign = side === 'long' ? 1 : -1
            const mark = isOwn ? ` ${index}` : ''
            const group = { name: `one${mark}`, onFill: 'cancel' } as const
            for (const part of [1, 2, 3]) {
                const id = `in ${part}${mark}`
                orders.enter(side, {
                    id,
                    ...(part === 1
                        ? {}
                        : { limit: close - part * sign, group }),
                })
                orders.exit({
                    id: `half ${id}`,
                    entry: id,
                    quantity: { percent: 50 },
                    takeProfit: close + part * sign,
                })
                orders.exit({
                    id: `rest ${id}`,
                    entry: id,
                    stopLoss: close - 4 * sign,
                    takeProfit: close + 4 * sign,
                })
            }
        }
    let most = 0
    for (const seed of SEEDS) {
        const bars = walk(400, seed)
        const settings = { entries: 3 }
        const [own, other] = [true, false].map(isOwn =>
            tradesOf(
                run(
                    bars,
                    (desk, bar) => {
                        // An older entry with the same name must not wait any more.
                        const before = desk.position.side
                        if (
                            before === null ||
                            (bar.volume ?? 0) % 9 ===
                                (before === 'long' ? 1 : 0)
                        ) {
                            for (const id of desk.waiting) {
                                if (/^in/.test(id)) {
                                    desk.orders.cancel(id)
                                }
                            }
                        }
                        turning(isOwn)(desk, bar)
                    },
                    settings,
                ),
            ),
        )
        expect(other).toEqual(own)
        most = Math.max(most, own?.length ?? 0)
    }
    expect(most).toBeGreaterThan(50)
})

describe('closed and opened again at once', () => {
    test.each(['long', 'short'] as const)('%s', side => {
        const sign = side === 'long' ? 1 : -1
        const again =
            (names: Names) =>
            (desk: Desk, { close, volume }: Bar) => {
                if ((volume ?? 0) % 7 !== 0) {
                    return
                }
                const { index, orders } = desk
                orders.close()
                orders.enter(side, { id: names.entry(side, index) })
                for (const [part, quantity] of [3, 7].entries()) {
                    orders.exit({
                        id: `${names.exit(side, index)} ${part}`,
                        entry: names.of(side, index) ?? '',
                        quantity,
                        stopLoss: close - 2 * sign,
                        takeProfit: close + (1 + part) * sign,
                    })
                }
            }
        for (const seed of SEEDS) {
            const bars = walk(400, seed)
            expect(tradesOf(run(bars, again(ONE_NAME)))).toEqual(
                tradesOf(run(bars, again(OWN))),
            )
        }
    })
})

describe('what an exit is for', () => {
    const fillsOf = (
        steps: Parameters<typeof script>[0],
        prices: Parameters<typeof barsOf>,
        settings: Partial<Settings> = {},
    ) =>
        backtest(script(steps), barsOf(...prices), {
            instrument: { symbol: 'TEST' },
            settings: { capital: 10_000, size: { quantity: 10 }, ...settings },
        }).fills.map(({ id, side, quantity, price }) => [
            id,
            side,
            quantity,
            price,
        ])

    test('an entry that waits keeps its exit when the position before it is stopped', () => {
        expect(
            fillsOf(
                {
                    0: ({ orders }) => orders.enter('long', { id: 'in' }),
                    1: ({ orders }) => {
                        orders.enter('long', { id: 'in', stop: 105 })
                        orders.exit({
                            id: 'out',
                            entry: 'in',
                            stopLoss: 98,
                            takeProfit: 110,
                        })
                    },
                },
                [
                    flat(100),
                    flat(100),
                    [100, 100, 97, 97],
                    [100, 106, 100, 106],
                    [106, 111, 106, 111],
                ],
                { entries: 2 },
            ),
        ).toEqual([
            ['in', 'buy', 10, 100],
            ['out', 'sell', 10, 98],
            ['in', 'buy', 10, 105],
            ['out', 'sell', 10, 110],
        ])
    })

    test('an entry that is moved keeps it too', () => {
        expect(
            fillsOf(
                {
                    0: ({ orders }) => orders.enter('long', { id: 'in' }),
                    1: ({ orders }) => {
                        orders.enter('short', { id: 'in', limit: 103 })
                        orders.exit({
                            id: 'out',
                            entry: 'in',
                            stopLoss: 108,
                            takeProfit: 95,
                        })
                    },
                },
                [flat(100), flat(100), flat(100), flat(103), flat(95)],
            ),
        ).toEqual([
            ['in', 'buy', 10, 100],
            // It is above its loss of a short one, which for a long one is met at once.
            ['out', 'sell', 10, 100],
            ['in', 'sell', 10, 103],
            ['out', 'buy', 10, 95],
        ])
    })

    test('the prices of a long position are not for a short one that waits', () => {
        expect(
            fillsOf(
                {
                    0: ({ orders }) => orders.enter('long'),
                    1: ({ orders }) => {
                        orders.enter('short', { stop: 90 })
                        orders.exit({
                            id: 'out',
                            stopLoss: 95,
                            takeProfit: 110,
                        })
                    },
                },
                [flat(100), flat(100), flat(95), flat(90), flat(85)],
            ),
        ).toEqual([
            ['long', 'buy', 10, 100],
            ['out', 'sell', 10, 95],
            ['short', 'sell', 10, 90],
        ])
    })

    test('a part that was taken is not taken again from what is left', () => {
        expect(
            fillsOf(
                {
                    0: ({ orders }) => orders.enter('long', { id: 'in' }),
                    1: ({ orders }) => {
                        orders.enter('long', { id: 'in', limit: 90 })
                        orders.exit({
                            id: 'half',
                            entry: 'in',
                            quantity: { percent: 50 },
                            takeProfit: 105,
                        })
                    },
                },
                [
                    flat(100),
                    flat(100),
                    flat(105),
                    flat(106),
                    flat(90),
                    flat(105),
                    flat(106),
                ],
                { entries: 2 },
            ),
        ).toEqual([
            ['in', 'buy', 10, 100],
            ['half', 'sell', 5, 105],
            ['in', 'buy', 10, 90],
            ['half', 'sell', 5, 105],
        ])
    })

    test('an entry that is canceled takes its exit along', () => {
        const seen: (readonly string[])[] = []
        fillsOf(
            {
                0: ({ orders }) => orders.enter('long', { id: 'in' }),
                1: ({ orders }) => {
                    orders.close()
                    orders.enter('long', { id: 'in', limit: 90 })
                    orders.exit({ id: 'out', entry: 'in', stopLoss: 80 })
                },
                2: ({ orders, waiting }) => {
                    seen.push(waiting)
                    orders.cancel('in')
                },
                3: ({ waiting }) => seen.push(waiting),
            },
            [flat(100), flat(100), flat(100), flat(100)],
        )
        expect(seen).toEqual([['in', 'out'], []])
    })
})
