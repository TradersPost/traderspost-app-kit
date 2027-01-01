import { expect, test } from 'vitest'
import { defineIndicator, indicate } from '../src/index.ts'
import { sma } from '../src/indicators.ts'
import { barsOf, flat } from './bars.ts'

const middle = defineIndicator({
    name: 'Middle',
    inputs: { length: { kind: 'number', default: 2, min: 1 } },
    place: 'prices',
    lines: { middle: { color: '#2962FF' } },
    start({ length }) {
        const average = sma(length)

        return bar => ({ middle: average.next(bar.close) })
    },
})

test('an indicator says something at each bar, and starts over in each run', () => {
    const bars = barsOf(flat(10), flat(20), flat(30))

    expect(indicate(middle, bars)).toEqual([
        { middle: Number.NaN },
        { middle: 15 },
        { middle: 25 },
    ])
    expect(indicate(middle, bars, { length: 1 }).at(-1)).toEqual({ middle: 30 })
})

test('an input that it does not take is refused', () => {
    expect(() => indicate(middle, [], { length: 0 })).toThrow('at least 1')
})
