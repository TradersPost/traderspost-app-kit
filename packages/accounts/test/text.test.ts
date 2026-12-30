import { expect, test } from 'vitest'
import { orderText, profitText, waitsFor, when } from '../src/text.ts'
import { orderWith } from './orders.ts'

test('an order is told in one line', () => {
    expect(orderText(orderWith({ limitPrice: '99.5' }))).toBe(
        'Buy 10 AAPL, limit 99.50',
    )
    expect(orderText(orderWith({ type: 'market', side: 'sell' }))).toBe(
        'Sell 10 AAPL, market',
    )
})

test('a profit always has its sign', () => {
    expect(profitText(1234.5)).toBe('+1,234.50')
    expect(profitText(-3)).toBe('−3.00')
    expect(profitText(null)).toBe('–')
})

test('the price an order waits for is told, whatever its type', () => {
    const waits = (parts: Parameters<typeof orderWith>[0]) =>
        waitsFor(orderWith(parts))

    expect(waits({ limitPrice: '99.5' })).toBe('99.50')
    expect(waits({ stopPrice: '95', limitPrice: '94' })).toBe(
        '95.00, limit 94.00',
    )
    expect(waits({ trailType: 'percent', trailPercent: '2' })).toBe('2% trail')
    expect(waits({ type: 'market' })).toBe('–')
})

test('a time has its day only when it was not today', () => {
    const now = new Date(2027, 0, 4, 15)

    expect(when(new Date(2027, 0, 4, 9, 30).getTime(), now)).not.toMatch(/Jan/)
    expect(when(new Date(2027, 0, 3, 9, 30).getTime(), now)).toMatch(/Jan 3/)
    expect(when(new Date(2026, 11, 3, 9, 30).getTime(), now)).toMatch(/2026/)
    expect(when(0, now)).toBe('–')
})
