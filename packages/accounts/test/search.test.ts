import type { TradersPostClient } from '@traderspost/sdk'
import { beforeEach, expect, test, vi } from 'vitest'
import { optionOf, SymbolSearch } from '../src/search.ts'
import { ACCOUNT } from './orders.ts'

const ticker = (name: string, parts: object = {}) => ({
    name,
    assetClass: 'us_equity',
    description: `About ${name}`,
    currentContract: null,
    ...parts,
})
const list = vi.fn()
const search = new SymbolSearch({
    tickers: { list },
} as unknown as TradersPostClient)
const FUTURES = { ...ACCOUNT, classes: ['futures' as const] }

beforeEach(() => {
    list.mockReset()
})

test('puts the exact symbol first, and leaves out what the account does not trade', async () => {
    list.mockResolvedValue({
        data: [
            ticker('AAPL'),
            ticker('AA'),
            ticker('AA', { assetClass: 'crypto' }),
        ],
    })
    const rows = await search.find(' aa ', ACCOUNT)

    expect(rows.map(({ symbol }) => symbol)).toEqual(['AA', 'AAPL'])
    expect(list).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ query: 'AA', connectionAccountId: 'one' }),
    )
})

test('finds a pair however it is written', async () => {
    list.mockResolvedValue({ data: [] })
    await search.find('btcusd', ACCOUNT)

    expect(list.mock.calls.map(([{ query }]) => query)).toEqual([
        'BTCUSD',
        'BTC-USD',
        'BTC/USD',
    ])
})

test('offers the current contracts of futures, which are read once', async () => {
    list.mockImplementation(async ({ query }) => ({
        data: [
            ticker(query, {
                assetClass: 'futures',
                currentContract: { name: `${query}H2027` },
            }),
        ],
    }))
    const rows = await search.find('', FUTURES)
    await search.find('', FUTURES)

    expect(rows[0]).toMatchObject({ symbol: 'ESH2027', root: 'ES' })
    expect(list).toHaveBeenCalledTimes(rows.length)
})

test('reads what the symbol of an option says', () => {
    expect(optionOf('AAPL 270115C340')).toEqual({
        root: 'AAPL',
        expires: '2027-01-15',
        kind: 'call',
        strike: '340',
    })
    expect(optionOf('AAPL')).toBeNull()
})
