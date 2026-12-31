import { describe, expect, test } from 'vitest'
import {
    backtest,
    backtestInPieces,
    defineStrategy,
    Run,
} from '../src/index.ts'
import { atr, cross, ema } from '../src/indicators.ts'
import { barsOf, flat, script, walk } from './bars.ts'

const trending = defineStrategy({
    name: 'Averages',
    inputs: {
        fast: { kind: 'number', default: 5, min: 1 },
        slow: { kind: 'number', default: 20, min: 1 },
        sides: { kind: 'choice', default: 'both', choices: ['both', 'long'] },
    },
    settings: { size: { percentOfEquity: 50 }, commission: { percent: 0.05 } },
    start(desk) {
        const fast = ema(desk.inputs.fast)
        const slow = ema(desk.inputs.slow)
        const range = atr(14)
        const crossed = cross()

        return bar => {
            const quick = fast.next(bar.close)
            const calm = slow.next(bar.close)
            const usual = range.next(bar)
            desk.plot('Fast', quick)
            const went = crossed.next(quick, calm)
            if (went === 'up') {
                desk.orders.enter('long', {
                    stopLoss: { points: 2 * usual },
                    trail: { by: { points: 3 * usual } },
                })
            } else if (went === 'down') {
                if (desk.inputs.sides === 'both') {
                    desk.orders.enter('short', {
                        takeProfit: { points: 3 * usual },
                        stopLoss: { points: 2 * usual },
                    })
                } else {
                    desk.orders.close()
                }
            }
        }
    },
})
const options = { instrument: { symbol: 'TEST' } }
const bars = walk(3000)

describe('a run', () => {
    test('gives the same result each time', () => {
        const result = backtest(trending, bars, options)
        expect(result.trades.length).toBeGreaterThan(50)
        expect(backtest(trending, bars, options)).toEqual(result)
    })

    test('knows nothing of what comes later', () => {
        const all = backtest(trending, bars, options)
        const some = backtest(trending, bars.slice(0, 1500), options)
        const end = bars[1499]?.time ?? 0
        expect(some.fills).toEqual(all.fills.filter(({ time }) => time <= end))
        expect(some.equity).toEqual(all.equity.slice(0, 1500))
    })

    test('is the same bar by bar, and in pieces', async () => {
        const result = backtest(trending, bars, options)
        const run = new Run(trending, options)
        const steps = bars.map(bar => run.next(bar))
        expect(run.result()).toEqual(result)
        expect(steps.flatMap(({ fills }) => fills)).toEqual(result.fills)
        const parts: number[] = []
        expect(
            await backtestInPieces(trending, bars, {
                ...options,
                onProgress: part => parts.push(part),
            }),
        ).toEqual(result)
        expect(parts.at(-1)).toBe(1)
    })

    test('the money adds up', () => {
        const { trades, open, equity, summary, settings, fills } = backtest(
            trending,
            bars,
            options,
        )
        const net = [...trades, ...open].reduce(
            (total, trade) => total + trade.net,
            0,
        )
        expect(summary.net).toBeCloseTo(net, 6)
        expect(equity.at(-1)?.equity).toBeCloseTo(settings.capital + net, 6)
        expect(summary.fees).toBeCloseTo(
            fills.reduce((total, { fee }) => total + fee, 0),
            6,
        )
        expect(summary.trades).toBe(
            summary.wins +
                summary.losses +
                trades.filter(trade => trade.net === 0).length,
        )
    })

    test('trades only from the day it is told, with ready indicators', () => {
        const from = bars[1000]?.time ?? 0
        const result = backtest(trending, bars, { ...options, from })
        expect(result.bars).toBe(2000)
        expect(result.from).toBe(from)
        expect(result.fills.every(({ time }) => time > from)).toBe(true)
        expect(result.fills.length).toBeGreaterThan(0)
    })

    test('can be stopped', async () => {
        const stop = new AbortController()
        const slow = script({})
        const many = walk(400_000)
        await expect(
            backtestInPieces(slow, many, {
                ...options,
                signal: stop.signal,
                onProgress: () => stop.abort(),
            }),
        ).rejects.toThrow()
    })

    test('refuses bars that are not in order or not complete', () => {
        const run = new Run(script({}), options)
        const [bar] = barsOf(flat(100))
        if (bar === undefined) {
            throw new Error('No bar.')
        }
        run.next(bar)
        expect(() => run.next(bar)).toThrow('in the order')
        expect(() => run.next({ ...bar, time: 1, high: Number.NaN })).toThrow(
            'four prices',
        )
    })

    test('refuses inputs and settings that make no sense', () => {
        const start = (more: object) => () =>
            new Run(trending, { ...options, ...more })
        expect(start({ inputs: { fast: 0 } })).toThrow('at least 1')
        expect(start({ inputs: { sides: 'short' } })).toThrow('one of')
        expect(start({ inputs: { quick: 1 } })).toThrow('no input "quick"')
        expect(start({ settings: { capital: 0 } })).toThrow('more than zero')
        expect(start({ settings: { slippage: -1 } })).toThrow('less than zero')
    })
})

describe('the summary', () => {
    test('has the numbers of the trades', () => {
        const { summary } = backtest(
            script({
                0: ({ orders }) => orders.enter('long'),
                1: ({ orders }) => orders.close(),
                2: ({ orders }) => orders.enter('long'),
                3: ({ orders }) => orders.close(),
            }),
            barsOf(
                flat(100),
                flat(100),
                flat(110),
                [110, 110, 90, 100],
                flat(105),
            ),
            {
                ...options,
                settings: { capital: 10_000, size: { quantity: 10 } },
            },
        )
        expect(summary).toMatchObject({
            net: 50,
            netPercent: 0.5,
            won: 100,
            lost: -50,
            trades: 2,
            winRate: 0.5,
            profitFactor: 2,
            averageTrade: 25,
            bestTrade: 100,
            worstTrade: -50,
            // From 10,100 at the open down to 9,900 at the low of the bar.
            maxDrawdown: 200,
            priceChangePercent: 5,
            timeInMarket: 0.4,
            sharpe: null,
        })
    })

    test('says nothing of what there is not', () => {
        const { summary } = backtest(script({}), barsOf(flat(1)), options)
        expect(summary).toMatchObject({
            net: 0,
            winRate: null,
            profitFactor: null,
            averageTrade: null,
            sharpe: null,
        })
    })
})

test('orders can be taken out of the desk, and what changes cannot', () => {
    const bars = [1, 2, 3, 4].map(time => ({
        time,
        open: 10,
        high: 11,
        low: 9,
        close: 10,
        volume: 1,
    }))
    const options = { instrument: { symbol: 'ABC' } }
    const kept = defineStrategy({
        name: 'Kept',
        start:
            ({ orders }) =>
            () =>
                orders.enter('long'),
    })
    expect(backtest(kept, bars, { ...options, from: 3 }).fills).toMatchObject([
        { time: 4, side: 'buy' },
    ])
    const stale = defineStrategy({
        name: 'Stale',
        start:
            ({ position, orders }) =>
            () => {
                if (position.quantity === 0) {
                    orders.enter('long')
                }
            },
    })
    expect(() => backtest(stale, bars, options)).toThrow(/desk\.position/)
})
