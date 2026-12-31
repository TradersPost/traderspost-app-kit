import { expect, test } from 'vitest'
import { backtest, defineStrategy, Run } from '../src/index.ts'

const instrument = { symbol: 'TEST' }
const settings = { size: { quantity: 1 } }
const bar = (
    time: number,
    open: number,
    high: number,
    low: number,
    close: number,
) => ({ time, open, high, low, close })
/** Gets in at once, with a stop and a target. */
const strategy = defineStrategy({
    name: 'In',
    start(desk) {
        return () => {
            if (desk.index === 0) {
                desk.orders.enter('long', {
                    id: 'in',
                    stopLoss: 95,
                    takeProfit: 105,
                })
            }
        }
    },
})

test('fills as the price gets there, before the bar is closed', () => {
    const run = new Run(strategy, { instrument, settings })
    run.next(bar(1, 100, 101, 99, 100))
    expect(run.move(2, 101)).toMatchObject([{ id: 'in', price: 101 }])
    expect(run.position).toMatchObject({ side: 'long', price: 101 })
    expect(run.move(2, 104)).toEqual([])
    expect(run.equity).toBe(100_003)
    // The high of the bar comes first here, and a test of the closed bar would have met the stop.
    expect(run.move(2, 106)).toMatchObject([{ side: 'sell', price: 105 }])
    expect(run.move(2, 90)).toEqual([])
    const { trades, fills } = run.next(bar(2, 101, 106, 90, 92))
    expect(fills).toEqual([])
    expect(trades).toEqual([])
    expect(run.result().trades).toMatchObject([{ net: 4 }])
})

test('the same way through a bar gives the same as the bar', () => {
    const bars = [
        bar(1, 100, 101, 99, 100),
        bar(2, 101, 103, 98, 102),
        bar(3, 102, 104, 94, 96),
    ]
    const run = new Run(strategy, { instrument, settings })
    for (const one of bars) {
        const { time, open, high, low, close } = one
        const isUpFirst = high - open < open - low
        for (const price of [
            open,
            isUpFirst ? high : low,
            isUpFirst ? low : high,
        ]) {
            run.move(time, price)
        }
        run.next({ ...one, close })
    }
    expect(run.result()).toEqual({
        ...backtest(strategy, bars, { instrument, settings }),
        // The way was seen, not guessed.
        detail: 1,
    })
})

test('the bars stay in order', () => {
    const run = new Run(strategy, { instrument, settings })
    run.next(bar(1, 100, 101, 99, 100))
    expect(() => run.move(1, 100)).toThrow('in the order of their time')
    run.move(2, 100)
    expect(() => run.move(3, 100)).toThrow('closed first')
    expect(() => run.next(bar(3, 1, 1, 1, 1))).toThrow('closed first')
    expect(() => run.move(2, Number.NaN)).toThrow('has to be a number')
})
