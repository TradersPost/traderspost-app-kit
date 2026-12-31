import { describe, expect, test } from 'vitest'
import { bigger, clockIn, minutes } from '../src/index.ts'
import {
    atr,
    bollinger,
    change,
    channel,
    cross,
    deviation,
    ema,
    type Line,
    macd,
    rma,
    rsi,
    sma,
    stochastic,
    vwap,
    wma,
} from '../src/indicators.ts'
import { barsOf } from './bars.ts'

const lineOf = (line: Line, values: number[]) =>
    values.map(value => line.next(value))
const NONE = Number.NaN

describe('indicators', () => {
    test('averages', () => {
        const values = [1, 2, 3, 6]
        expect(lineOf(sma(3), values)).toEqual([NONE, NONE, 2, 11 / 3])
        expect(lineOf(ema(3), values)).toEqual([NONE, NONE, 2, 4])
        expect(lineOf(rma(3), values)).toEqual([NONE, NONE, 2, 2 + 4 / 3])
        expect(lineOf(wma(3), values)).toEqual([NONE, NONE, 14 / 6, 26 / 6])
    })

    test('change and deviation', () => {
        expect(lineOf(change(2), [1, 2, 5, 9])).toEqual([NONE, NONE, 4, 7])
        expect(lineOf(deviation(2), [1, 3, 3])).toEqual([NONE, 1, 0])
    })

    test('rsi', () => {
        // Ups of 2, 0, 1 and downs of 0, 1, 0: 1 and 1/3, then moved by a third.
        const [, , , third, fourth] = lineOf(rsi(3), [10, 12, 11, 12, 15])
        expect(third).toBeCloseTo(75, 10)
        expect(fourth).toBeCloseTo(100 - 100 / (1 + 15 / 9 / (2 / 9)), 10)
        expect(lineOf(rsi(2), [1, 2, 3])).toEqual([NONE, NONE, 100])
    })

    test('those of bars', () => {
        const bars = barsOf([10, 12, 9, 11], [14, 15, 13, 14], [14, 14, 10, 10])
        const range = atr(2)
        expect(bars.map(bar => range.next(bar))).toEqual([NONE, 3.5, 3.75])
        const between = channel(2)
        expect(bars.map(bar => between.next(bar)).at(-1)).toEqual({
            upper: 15,
            middle: 12.5,
            lower: 10,
        })
        const place = stochastic(3)
        expect(bars.map(bar => place.next(bar)).at(-1)).toBeCloseTo(100 / 6, 10)
        const average = vwap()
        const [first, second] = bars.map((bar, index) =>
            average.next(bar, index === 1),
        )
        expect(first).toBeCloseTo(32 / 3, 10)
        expect(second).toBe(14)
    })

    test('bands and macd', () => {
        const band = bollinger(2, 2)
        band.next(1)
        expect(band.next(3)).toEqual({ upper: 4, middle: 2, lower: 0 })
        const both = macd(1, 2, 2)
        expect([1, 3, 6].map(value => both.next(value)).at(-1)).toEqual({
            line: 6 - (2 + (2 / 3) * 4),
            signal: (1 + (6 - (2 + (2 / 3) * 4))) / 2,
            histogram: expect.any(Number),
        })
    })

    test('a cross is told once', () => {
        const crossed = cross()
        expect(
            [NONE, -1, 0, 1, 2, -1].map(value => crossed.next(value, 0)),
        ).toEqual([null, null, null, 'up', null, 'down'])
    })

    test('a length has to be one', () => {
        expect(() => sma(0)).toThrow('whole number')
        expect(() => ema(1.5)).toThrow('whole number')
    })
})

describe('time', () => {
    test('a clock in a zone, also when the clocks change', () => {
        const clock = clockIn('America/New_York')
        expect(clock(Date.parse('2027-01-04T14:30:00Z'))).toEqual({
            day: '2027-01-04',
            hour: 9,
            minute: 30,
            weekday: 1,
        })
        expect(clock(Date.parse('2027-07-05T03:59:00Z'))).toMatchObject({
            day: '2027-07-04',
            hour: 23,
            weekday: 7,
        })
        expect(
            clockIn('Asia/Kolkata')(Date.parse('2027-01-01T18:40:00Z')),
        ).toMatchObject({ day: '2027-01-02', hour: 0, minute: 10 })
    })

    test('a bigger bar comes only when it is over', () => {
        const small = barsOf([1, 3, 1, 2], [2, 5, 2, 4], [4, 4, 0, 1])
        const two = bigger(minutes(2))
        expect(small.map(bar => two.next(bar))).toEqual([
            null,
            null,
            { time: 0, open: 1, high: 5, low: 1, close: 4, volume: 200 },
        ])
    })
})
