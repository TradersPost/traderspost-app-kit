import { describe, expect, test } from 'vitest'
import {
    type Bar,
    backtest,
    backtestTogether,
    defineStrategy,
    inspect,
    luckOf,
    measuresOf,
    type Result,
    search,
    sizeOf,
    walkForward,
} from '../src/index.ts'
import { ema } from '../src/indicators.ts'
import { barsOf, flat, script, walk } from './bars.ts'

const DAY = 86_400_000
const instrument = { symbol: 'TEST' }
const daily = (prices: number[]): Bar[] =>
    barsOf(...prices.map(flat)).map((bar, index) => ({
        ...bar,
        time: Date.parse('2026-01-01') + index * DAY,
    }))

const averages = defineStrategy({
    name: 'Averages',
    inputs: {
        fast: { kind: 'number', default: 5, min: 1 },
        slow: { kind: 'number', default: 20, min: 1 },
    },
    start(desk) {
        const fast = ema(desk.inputs.fast)
        const slow = ema(desk.inputs.slow)

        return ({ close }) => {
            const [quick, calm] = [fast.next(close), slow.next(close)]
            if (quick > calm && desk.position.side === null) {
                desk.orders.enter('long')
            } else if (quick < calm) {
                desk.orders.close()
            }
        }
    },
})
const bars = walk(3000)
const asked = { strategy: averages, bars, instrument }

describe('measures', () => {
    // Buys 10 for 100, 120 and 90, and gets out at 110, 100 and 120: +100, −200, +300.
    const result = backtest(
        script({
            0: ({ orders }) => orders.enter('long'),
            1: ({ orders }) => orders.close(),
            2: ({ orders }) => orders.enter('long'),
            3: ({ orders }) => orders.close(),
            4: ({ orders }) => orders.enter('long'),
            5: ({ orders }) => orders.close(),
        }),
        daily([100, 100, 110, 120, 100, 90, 120]),
        {
            instrument,
            settings: { capital: 1_000, size: { quantity: 10 }, margin: 0 },
        },
    )
    const measures = measuresOf(result)

    test('of the trades', () => {
        expect(result.trades.map(({ net }) => net)).toEqual([100, -200, 300])
        expect(measures.all).toMatchObject({
            trades: 3,
            wins: 2,
            losses: 1,
            net: 200,
            profitFactor: 2,
            averageWin: 200,
            averageLoss: -200,
            payoff: 1,
            bestPart: 0.75,
            averageBars: 1,
            mostWinsInARow: 1,
            mostLossesInARow: 1,
        })
        expect(measures.short).toMatchObject({ trades: 0, winRate: null })
        // Two of three won as much as the other lost.
        expect(measures.kelly).toBeCloseTo(1 / 3)
    })

    test('of the account', () => {
        expect(result.equity.map(({ equity }) => equity)).toEqual([
            1000, 1000, 1100, 1100, 900, 900, 1200,
        ])
        expect(measures.falls).toMatchObject([
            { money: 200, days: 3, to: Date.parse('2026-01-07') },
        ])
        expect(measures.recovery).toBe(1)
        expect(measures.mostRise).toBe(300)
        expect(measures.held).toEqual({
            net: 200,
            percent: 20,
            maxDrawdownPercent: 25,
        })
        expect(measures.months).toEqual([
            { name: '2026-01', net: 200, percent: 20 },
        ])
        // A week says nothing of a year.
        expect(measures.yearly).toBeNull()
        expect(measures.sharpe).toBeNull()
    })

    test('of one that only holds are those of the price', () => {
        const prices = walk(400).map(({ close }) => close)
        const held = backtest(
            script({ 0: ({ orders }) => orders.enter('long') }),
            daily(prices),
            {
                instrument: { ...instrument, quantityStep: 1e-9 },
                settings: { fillAt: 'close' },
            },
        )
        const { beta, alpha, yearly, held: price } = measuresOf(held)
        expect(beta).toBeCloseTo(1, 4)
        expect(alpha).toBeCloseTo(0, 2)
        expect(held.summary.netPercent).toBeCloseTo(price.percent, 4)
        expect(yearly).toBeCloseTo(
            100 * ((1 + price.percent / 100) ** (365.25 / 400) - 1),
            4,
        )
    })
})

describe('luck', () => {
    const result = backtest(averages, bars, { instrument })

    test('another order ends at the same money', () => {
        const luck = luckOf(result, { draw: 'order', runs: 200 })
        const made = result.summary.netPercent
        expect(luck?.net[5]).toBeCloseTo(made, 6)
        expect(luck?.net[95]).toBeCloseTo(made, 6)
        expect(luck?.drawdown[5]).toBeLessThan(luck?.drawdown[95] ?? 0)
    })

    test('drawing again spreads around it, the same each time', () => {
        const luck = luckOf(result)
        expect(luckOf(result)).toEqual(luck)
        expect(luckOf(result, { seed: 2 })).not.toEqual(luck)
        const { net } = luck ?? { net: { 5: 0, 95: 0 } }
        expect(net[5]).toBeLessThan(result.summary.netPercent)
        expect(net[95]).toBeGreaterThan(result.summary.netPercent)
        expect(luck?.paths.at(-1)?.trade).toBe(result.trades.length)
        expect(luck?.paths.length).toBeLessThanOrEqual(101)
    })

    test('is nothing without trades', () => {
        expect(luckOf({ trades: [], settings: result.settings })).toBeNull()
    })
})

describe('a search', () => {
    const space = {
        fast: { from: 2, to: 10, step: 2 },
        slow: { from: 10, to: 40, step: 10 },
    }

    test('tries all of them, and has the best first', async () => {
        expect(sizeOf(space)).toBe(20)
        const seen: number[] = []
        const tried = await search(asked, {
            space,
            allows: ({ fast, slow }) => Number(fast) < Number(slow),
            onTried: (_, count) => seen.push(count),
        })
        expect(tried).toHaveLength(19)
        expect(seen).toHaveLength(19)
        const nets = tried.map(({ summary }) => summary.net)
        expect(nets).toEqual([...nets].sort((a, b) => b - a))
        const [best] = tried
        const alone = backtest(averages, bars, {
            instrument,
            inputs: best?.inputs ?? {},
        })
        expect(alone.summary).toEqual(best?.summary)
        // The neighbors of 4 and 20 are 2, 6, 10 and 30.
        const at = (fast: number, slow: number) =>
            tried.find(
                ({ inputs }) => inputs.fast === fast && inputs.slow === slow,
            )
        const around = [at(2, 20), at(6, 20), at(4, 10), at(4, 30)].map(
            one => one?.score ?? 0,
        )
        expect(at(4, 20)?.nearby).toBeCloseTo(
            around.reduce((a, b) => a + b) / 4,
            4,
        )
    })

    test('gets near the best without trying all', async () => {
        const wide = {
            fast: { from: 1, to: 40, step: 1 },
            slow: { from: 1, to: 80, step: 1 },
        }
        const made = (x: number, y: number) =>
            1000 - (x - 31) ** 2 - (y - 62) ** 2
        const some = await search(asked, {
            space: wide,
            way: 'smart',
            tries: 300,
            goal: ({ inputs }) =>
                made(Number(inputs.fast), Number(inputs.slow)),
            run: async inputs =>
                ({
                    inputs,
                    summary: { trades: 1 },
                }) as unknown as Result,
        })
        expect(some).toHaveLength(300)
        expect(some[0]?.score).toBeGreaterThan(990)
        const random = await search(asked, {
            space: wide,
            way: 'random',
            tries: 5,
        })
        expect(random).toHaveLength(5)
    })

    test('says what is wrong before it runs for hours', async () => {
        await expect(search(asked, { space, tries: 10 })).rejects.toThrow(
            '20 runs',
        )
        await expect(search(asked, { space: { fast: [0] } })).rejects.toThrow(
            'at least 1',
        )
        await expect(
            search(asked, { space, signal: AbortSignal.abort() }),
        ).rejects.toThrow('abort')
    })

    test('one with too few trades has no score', async () => {
        const [best] = await search(asked, { space, fewestTrades: 1e6 })
        expect(best?.score).toBeNull()
    })
})

test('walking forward tries inputs on bars they were not found on', async () => {
    const { windows, result, efficiency } = await walkForward(asked, {
        space: { fast: [3, 5, 8], slow: [15, 30] },
        windows: 4,
        learn: 2,
    })
    expect(windows).toHaveLength(4)
    for (const [index, { learned, tested }] of windows.entries()) {
        expect(learned.to).toBe(tested.from)
        expect(tested.from).toBe(windows[index - 1]?.tested.to ?? tested.from)
    }
    expect(windows.at(-1)?.tested.to).toBeGreaterThan(bars.at(-1)?.time ?? 0)
    expect(result.bars).toBe(2000)
    expect(result.summary.net).toBeCloseTo(
        windows.reduce((net, { after }) => net + after.net, 0),
        4,
    )
    expect(result.equity.at(-1)?.equity).toBeCloseTo(
        100_000 + result.summary.net,
        4,
    )
    expect(efficiency === null || Number.isFinite(efficiency)).toBe(true)
    // The first test alone, with what it needs to start.
    const [first] = windows
    const middle = bars.findIndex(({ time }) => time === first?.tested.from)
    expect(
        backtest(averages, bars.slice(middle - 300, middle + 500), {
            instrument,
            inputs: first?.inputs ?? {},
            from: first?.tested.from ?? 0,
            isClosedAtEnd: true,
        }).summary,
    ).toEqual(first?.after)
})

describe('inspecting', () => {
    test('a good one has nothing', async () => {
        expect(
            await inspect({ ...asked, from: bars[1000]?.time ?? 0 }),
        ).toEqual({ isRepeatable: true, seesAhead: null, needsWarmUp: false })
    })

    test('finds one that knows the future', async () => {
        // Of all bars it was given, which are more than there were then.
        const cheat = (all: Bar[]) =>
            defineStrategy({
                name: 'Cheat',
                start: desk => () => {
                    const later = all[desk.index + 5]
                    if (
                        later !== undefined &&
                        later.close > (desk.past(0)?.close ?? 0)
                    ) {
                        desk.orders.enter('long')
                    } else {
                        desk.orders.close()
                    }
                },
            })
        // The run is cut, and what it looks at with it.
        let given: Bar[] = bars
        const strategy = {
            ...cheat(bars),
            start: (desk: Parameters<ReturnType<typeof cheat>['start']>[0]) =>
                cheat(given).start(desk),
        }
        const cutting = new Proxy(bars, {
            get: (target, name) =>
                name === 'slice'
                    ? (from: number, to?: number) => {
                          given = target.slice(from, to)

                          return given
                      }
                    : Reflect.get(target, name),
        })
        const { isRepeatable, seesAhead } = await inspect({
            ...asked,
            strategy,
            bars: cutting,
        })
        expect(isRepeatable).toBe(true)
        expect(seesAhead).not.toBeNull()
    })

    test('finds one that is another each time, and one that needs more bars', async () => {
        let runs = 0
        const moody = defineStrategy({
            name: 'Moody',
            start: desk => {
                runs += 1
                const every = runs + 2

                return () =>
                    desk.index % every === 0
                        ? desk.orders.enter('long')
                        : desk.orders.close()
            },
        })
        expect(await inspect({ ...asked, strategy: moody })).toMatchObject({
            isRepeatable: false,
        })
        expect(
            await inspect({
                ...asked,
                from: bars[30]?.time ?? 0,
                inputs: { slow: 60 },
            }),
        ).toMatchObject({ needsWarmUp: true })
    })
})

describe('several symbols', () => {
    const member = (symbol: string, some: Bar[]) => ({
        instrument: { symbol },
        bars: some,
    })

    test('one alone is the same as a backtest', () => {
        const { members, result } = backtestTogether(averages, [
            member('TEST', bars),
        ])
        const alone = backtest(averages, bars, { instrument })
        expect(members).toEqual([alone])
        expect(result.trades).toEqual(
            alone.trades.map(trade => ({ ...trade, symbol: 'TEST' })),
        )
        expect(result.summary.net).toBe(alone.summary.net)
        expect(result.equity.map(({ equity }) => equity)).toEqual(
            alone.equity.map(({ equity }) => equity),
        )
    })

    test('share the money', () => {
        const always = script({ 0: ({ orders }) => orders.enter('long') })
        const settings = { capital: 10_000, size: { cash: 6_000 } }
        const { result } = backtestTogether(
            always,
            [
                member('ONE', daily([100, 100, 110])),
                member('TWO', daily([50, 50, 60])),
            ],
            { settings },
        )
        // 6,000 for the first, and what is left for the second.
        expect(result.open).toMatchObject([
            { symbol: 'ONE', quantity: 60, net: 600 },
            { symbol: 'TWO', quantity: 80, net: 800 },
        ])
        expect(result.equity.at(-1)?.equity).toBe(11_400)
        expect(result.mostInvested).toBe(11_400)
        expect(result.refusals).toMatchObject([{ reason: 'not enough money' }])
    })

    test('need not have the same bars', () => {
        const { result } = backtestTogether(averages, [
            member('ONE', walk(500)),
            member(
                'TWO',
                walk(700, 7).filter((_, index) => index % 3 > 0),
            ),
        ])
        expect(result.bars).toBe(633)
        expect(result.equity.at(-1)?.equity).toBeCloseTo(
            100_000 + result.summary.net,
            4,
        )
        const closed = result.trades.map(({ exit }) => exit?.time ?? 0)
        expect(closed).toEqual([...closed].sort((a, b) => a - b))
    })
})
