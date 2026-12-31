import type { TradersPostClient } from '@traderspost/sdk'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ACCOUNT } from '../../accounts/test/orders.ts'
import { Quote } from '../src/quote.ts'

const quote = vi.fn()
const tickers = vi.fn()
const bars = vi.fn()
const client = {
    quotes: { get: quote },
    tickers: { list: tickers },
    bars: { listMarketData: bars, list: bars },
} as unknown as TradersPostClient

const MNQ = { symbol: 'MNQH2027', assetClass: 'futures', about: '' } as const
const FEED = { name: 'traderspost', label: 'TradersPost' }

beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    bars.mockResolvedValue({ data: [] })
    tickers.mockReset().mockResolvedValue({
        data: [{ name: 'MNQH2027', minMove: '0.25', pointValue: '2' }],
    })
})

afterEach(() => void vi.useRealTimers())

test('knows the step of a contract when the broker has no quotes', async () => {
    quote.mockRejectedValue(new Error('This broker does not support quotes.'))
    const charted = new Quote(client)
    charted.load(ACCOUNT, FEED, MNQ)

    await vi.waitFor(() => expect(charted.minMove).toBe('0.25'))
    expect(charted.pointValue).toBe('2')
})

test('goes by the broker when it says the step', async () => {
    quote.mockResolvedValue({ minMove: '0.5', pointValue: '5' })
    const charted = new Quote(client)
    charted.load(ACCOUNT, FEED, MNQ)

    await vi.waitFor(() => expect(charted.minMove).toBe('0.5'))
    expect(tickers).not.toHaveBeenCalled()
})

test('stops waiting for a price that does not come', async () => {
    bars.mockRejectedValue(new Error('none'))
    const charted = new Quote(client)
    const loaded = charted.load(ACCOUNT, FEED, MNQ)
    expect(charted.isLoading).toBe(true)
    await loaded

    expect(charted.isLoading).toBe(false)
    expect(charted.text).toBeNull()
})

test('asks the broker for the step of a symbol once', async () => {
    quote.mockReset().mockResolvedValue({
        minMove: '0.5',
        pointValue: '5',
        status: 'delayed',
    })
    const charted = new Quote(client)
    const feed = { ...FEED, account: 'one' }
    for (const symbol of ['MNQH2027', 'ESH2027', 'MNQH2027']) {
        await charted.load(ACCOUNT, feed, { ...MNQ, symbol })
        await vi.waitFor(() => expect(charted.minMove).toBe('0.5'))
        expect(charted.isDelayed).toBe(true)
    }

    expect(quote).toHaveBeenCalledTimes(2)
})

test.each([
    ['at night', '2027-01-06T05:30:00Z', '+5.00 (+5.00%)'],
    ['before the market opens', '2027-01-06T13:00:00Z', '+0.00 (+0.00%)'],
])('goes by the right close for a price %s', async (_, now, change) => {
    vi.useFakeTimers({ now: new Date(now), toFake: ['Date'] })
    quote.mockResolvedValue({})
    const day = { open: '100', high: '105', low: '100', volume: '1' }
    bars.mockResolvedValue({
        data: [
            { ...day, time: new Date('2027-01-04T05:00:00Z'), close: '100' },
            { ...day, time: new Date('2027-01-05T05:00:00Z'), close: '105' },
        ],
    })
    const charted = new Quote(client)
    await charted.load(ACCOUNT, FEED, {
        symbol: 'AAPL',
        assetClass: 'us_equity',
        about: '',
    })
    charted.traded({
        time: Date.now(),
        open: 105,
        high: 105,
        low: 105,
        close: 105,
        volume: 1,
    })

    expect(charted.text?.change).toBe(change)
})
