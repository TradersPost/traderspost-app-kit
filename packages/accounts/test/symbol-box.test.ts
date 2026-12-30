import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Instrument } from '../src/accounts.ts'
import { SymbolBox } from '../src/symbol-box.ts'
import { ACCOUNT } from './orders.ts'

const row = (symbol: string): Instrument => ({
    symbol,
    assetClass: 'us_equity',
    about: '',
})
const find = vi.fn(async (text: string) =>
    text === '' ? [row('SPY'), row('QQQ')] : [row(text.toUpperCase())],
)

beforeEach(() => {
    vi.useFakeTimers()
    find.mockClear()
})
afterEach(() => vi.useRealTimers())

test('searches once the person stops typing', async () => {
    const box = new SymbolBox(ACCOUNT, find)
    box.type('a')
    box.type('aa')
    await vi.runAllTimersAsync()

    expect(find).toHaveBeenCalledOnce()
    expect(box.rows).toEqual([row('AA')])
})

test('Enter takes what is typed, not a suggestion for what was typed before', async () => {
    const box = new SymbolBox(ACCOUNT, find)
    box.open()
    await vi.runAllTimersAsync()
    box.type('msft')

    expect(await box.take('AAPL')).toEqual(row('MSFT'))
})

test('Enter before anything came keeps the symbol that is shown', async () => {
    const box = new SymbolBox(ACCOUNT, find)
    box.open()

    expect(await box.take('AAPL')).toEqual(row('AAPL'))
})

test('the arrows go round the suggestions', async () => {
    const box = new SymbolBox(ACCOUNT, find)
    box.open()
    await vi.runAllTimersAsync()
    box.move(-1)
    expect(await box.take('AAPL')).toEqual(row('QQQ'))
    box.move(1)
    expect(box.active).toBe(0)
})
