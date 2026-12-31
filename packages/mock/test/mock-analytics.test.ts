import { createClient } from '@traderspost/sdk'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { type Mock, startMock } from '../src/index.ts'

let mock: Mock
let client: ReturnType<typeof createClient>

beforeAll(async () => {
    mock = await startMock()
    client = createClient({ baseUrl: mock.url, token: mock.token })
})
afterAll(() => mock.close())

const RANGE = { dateRange: 'last_60_days' } as const
const sum = (parts: { netPnl: string | null }[]) =>
    parts.reduce((all, { netPnl }) => all + Number(netPnl), 0)

test('everything that is asked of the same trades adds up to the same', async () => {
    const [{ metrics, hourlyPnl }, curve, calendar, breakdown] =
        await Promise.all([
            client.analytics.getSummary(RANGE),
            client.analytics.getCumulativePnl(RANGE),
            client.analytics.getCalendar({ ...RANGE, interval: 'week' }),
            client.analytics.getBreakdown({ ...RANGE, groupBy: 'strategy' }),
        ])
    const trades = []
    for await (const trade of client.analytics.listTradesAll({
        ...RANGE,
        limit: 20,
    })) {
        trades.push(trade)
    }
    const net = Number(metrics.netPnl)

    expect(trades.length).toBeGreaterThan(50)
    expect(trades).toHaveLength(metrics.tradeCount)
    expect(new Set(trades.map(({ id }) => id)).size).toBe(trades.length)
    for (const parts of [
        trades,
        hourlyPnl,
        curve.points,
        calendar.periods,
        breakdown.groups,
    ]) {
        expect(sum(parts)).toBeCloseTo(net, 0)
    }
    expect(Number(curve.points.at(-1)?.cumulativePnl)).toBeCloseTo(net, 0)
    expect(breakdown.groups.map(({ name }) => name).toSorted()).toEqual([
        'Apple breakout',
        null,
    ])
})

test('the filters leave only what fits', async () => {
    const { id } = mock.at('tradovate')
    const { data } = await client.analytics.listTrades({
        ...RANGE,
        connectionAccountId: id,
        side: 'sell',
        limit: 5,
    })

    expect(data).toHaveLength(5)
    for (const trade of data) {
        expect(trade).toMatchObject({
            connectionAccountId: id,
            side: 'sell',
            assetClass: 'futures',
        })
    }
    await expect(
        client.analytics.listTrades({ mode: 'paper' }),
    ).rejects.toMatchObject({ status: 422 })
})

test('no trades are zero trades, and no numbers that look like some', async () => {
    const { metrics } = await client.analytics.getSummary({
        startDate: '2020-01-01',
        endDate: '2020-01-31',
    })

    expect(metrics).toMatchObject({
        tradeCount: 0,
        netPnl: null,
        maxDrawdown: null,
        profitFactor: null,
    })
})

test('the stream tells of a new result', async () => {
    const stream = client.stream({
        subscriptions: [{ endpoint: 'events', channels: ['analytics'] }],
    })
    const told = new Promise(resolve =>
        stream.on('*', event => {
            if (event.type === 'subscribed') {
                mock.addResult('alpaca')
            } else if (event.type === 'app.event') {
                resolve(event.channel)
            }
        }),
    )
    const running = stream.start()
    expect(await told).toBe('analytics')
    stream.close()
    await running
})
