import { afterEach, expect, test, vi } from 'vitest'
import {
    type Mock,
    type MockBar,
    type MockOptions,
    startMock,
} from '../src/index.ts'

let mock: Mock | undefined
afterEach(async () => {
    vi.unstubAllEnvs()
    vi.useRealTimers()
    await mock?.close()
    // All mocks share one market.
    await (await startMock()).close()
})

async function start(options: MockOptions) {
    mock = await startMock(options)
    const { url, token } = mock
    const get = async (path: string) =>
        (
            await fetch(url + path, {
                headers: { authorization: `Bearer ${token}` },
            })
        ).json()

    return {
        bars: async (symbol: string, timeframe = '1m', more = '') =>
            (
                await get(
                    `/v1/market-data/traderspost/bars?symbol=${encodeURIComponent(symbol)}&timeframe=${timeframe}${more}`,
                )
            ).data as MockBar[],
        get,
    }
}

const START = Date.parse('2026-03-02T14:30:00Z')
const minute = (i: number, [open, high, low, close]: number[]): MockBar => ({
    time: new Date(START + i * 60_000).toISOString(),
    open: String(open),
    high: String(high),
    low: String(low),
    close: String(close),
    volume: '10',
})
const BARS = [
    minute(0, [100, 105, 99, 104]),
    minute(1, [104, 104, 90, 91]),
    minute(2, [91, 95, 91, 94]),
]

test('the market starts on another day, and its orders are of that day', async () => {
    const { bars } = await start({ market: { from: '2026-03-02T15:00:00Z' } })
    expect((await bars('BTC-USD')).at(-1)?.time).toBe(
        '2026-03-02T15:00:00.000Z',
    )
    const order = mock?.at('coinbase').broker.send({
        symbol: 'BTC-USD',
        side: 'buy',
        order_type: 'market',
        quantity: 1,
    })
    expect(order?.filled_at).toMatch(/^2026-03-02T15:00:0/)
})

test('the time goes faster', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const { bars } = await start({
        market: { from: '2026-03-02T15:00:00Z', speed: 60 },
    })
    vi.setSystemTime(Date.now() + 10_000)
    expect((await bars('BTC-USD')).at(-1)?.time).toBe(
        '2026-03-02T15:10:00.000Z',
    )
})

test('it plays back the prices of a recording, and not those that come later', async () => {
    const { bars, get } = await start({
        market: {
            from: new Date(START + 120_000),
            recordings: [
                { symbol: 'AAPL', bars: BARS },
                { symbol: 'NEW', bars: BARS },
            ],
        },
    })
    const all = await bars('AAPL')
    expect(all.slice(0, 2)).toEqual(BARS.slice(0, 2))
    expect(all[2]).toMatchObject({ open: '91', close: '91', high: '91' })
    expect(await bars('NEW', '5m')).toMatchObject([
        { open: '100', high: '105', low: '90', close: '91', volume: '30' },
    ])
    const { symbol } = await get(
        '/v1/market-data/traderspost/bars?symbol=NEW&timeframe=1m',
    )
    expect(symbol).toBe('NEW')
    const order = mock?.at('alpaca').broker.send({
        symbol: 'AAPL',
        side: 'buy',
        order_type: 'market',
        quantity: 1,
    })
    expect(order?.average_fill_price).toBe('91')
})

test('whoever starts the app can set it', async () => {
    vi.stubEnv('MOCK_FROM', '2026-03-02T15:00:00Z')
    vi.stubEnv('MOCK_URL', 'http://127.0.0.1:1')
    mock = await startMock()
    expect(mock.url).toBe('http://127.0.0.1:1')
    const order = mock.at('alpaca').broker.send({
        symbol: 'AAPL',
        side: 'buy',
        order_type: 'market',
        quantity: 1,
    })
    expect(order.created_at).toMatch(/^2026-03-02T15:00:0/)
})

test('a wrong time is refused', async () => {
    await expect(startMock({ market: { speed: 1_000 } })).rejects.toThrow('600')
    await expect(startMock({ market: { from: '2999-01-01' } })).rejects.toThrow(
        'past',
    )
    await expect(startMock({ market: { from: 'x' } })).rejects.toThrow('past')
})

/** A Saturday. */
const WEEKEND = '2026-12-26T17:00:00Z'
const KINDS = ['us_equity', 'option', 'futures', 'forex', 'crypto']
const SYMBOLS = ['AAPL', 'MES', 'EUR/USD', 'BTC-USD']

test('everything trades on a weekend, and the clock and the calendar say so', async () => {
    const { bars, get } = await start({ market: { from: WEEKEND } })
    for (const kind of KINDS) {
        const ask = (what: string) =>
            get(`/v1/market/${what}?asset_class=${kind}`)
        expect(await ask('clock')).toMatchObject({
            is_market_day: true,
            phase: 'core',
        })
        expect((await ask('calendar')).data).toHaveLength(8)
    }
    for (const symbol of SYMBOLS) {
        const closes = (await bars(symbol)).slice(-60).map(one => one.close)
        expect(new Set(closes).size).toBeGreaterThan(5)
    }
    // The days before it are as they were, so a test of a strategy has no bars that there never were.
    const days = (await bars('AAPL', '1d')).slice(-4).map(one => one.time)
    expect(days.map(day => day.slice(0, 10))).toEqual([
        '2026-12-22',
        '2026-12-23',
        '2026-12-24',
        '2026-12-26',
    ])
})

test('with real hours only coins trade on a weekend', async () => {
    const { bars, get } = await start({
        market: { from: WEEKEND, hours: 'real' },
    })
    expect(await get('/v1/market/clock?asset_class=futures')).toMatchObject({
        phase: 'closed',
        next_market_open: '2026-12-27T23:00:00.000Z',
    })
    for (const symbol of SYMBOLS) {
        const last = (await bars(symbol)).at(-1)
        const isToday =
            Date.parse(last?.time ?? '') > Date.parse(WEEKEND) - 120_000
        expect(isToday).toBe(symbol === 'BTC-USD')
    }
})
