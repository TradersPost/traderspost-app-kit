import type { TradersPostClient } from '@traderspost/sdk'
import { afterEach, expect, test, vi } from 'vitest'
import { OptionChain, strikeRows } from '../src/chain.ts'
import { chainText, strikeText } from '../src/text.ts'
import { ACCOUNT } from './orders.ts'

afterEach(() => vi.restoreAllMocks())

const option = (symbol: string, price: string, root = 'AAPL') => ({
    symbol,
    price,
    root,
})

test('a put is beside the call of the same strike and root', () => {
    const rows = strikeRows(
        [option('c1', '5000', 'SPX'), option('c2', '5000', 'SPXW')],
        [option('p2', '5000', 'SPXW')],
    )

    expect(rows.map(row => [strikeText(row), row.put?.symbol])).toEqual([
        ['5,000 SPX', undefined],
        ['5,000 SPXW', 'p2'],
    ])
})

const AAPL = { symbol: 'AAPL', assetClass: 'us_equity', about: '' } as const
const chainOf = (options: object) =>
    new OptionChain(
        { options } as unknown as TradersPostClient,
        { quotes: () => () => {} },
        ACCOUNT,
        AAPL,
    )

test('says when a symbol has no options, and when they could not be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const none = chainOf({ listExpirations: async () => ({ data: [] }) })
    none.open()
    expect(chainText(none)).toBe('Loading')
    await vi.waitFor(() => expect(none.state).toBe('none'))
    expect(chainText(none)).toBe('There are no options on AAPL.')
    expect(none.isLoading).toBe(false)

    const failed = chainOf({
        listExpirations: async () => {
            throw new Error('away')
        },
    })
    failed.open()
    await vi.waitFor(() => expect(failed.state).toBe('failed'))
    expect(chainText(failed)).toBe('No answer came back.')
})
