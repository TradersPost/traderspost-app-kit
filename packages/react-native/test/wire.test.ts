import { expect, test } from 'vitest'
import { fromText, toText } from '../src/wire.ts'

test('dates come through as dates, wherever they are', () => {
    const at = new Date('2027-01-04T14:30:00Z')
    const value = { at, legs: [{ at, price: '1.50' }], none: null, open: true }

    expect(fromText(toText(value))).toEqual(value)
    expect(fromText(toText([null, ['AAPL']]))).toEqual([null, ['AAPL']])
})

test('leaves out what is not there', () => {
    expect(fromText(toText({ id: 1, with: undefined }))).toEqual({ id: 1 })
})
