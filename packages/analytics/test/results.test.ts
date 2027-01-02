import { ApiError, type TradersPostClient } from '@traderspost/sdk'
import { beforeEach, expect, test, vi } from 'vitest'
import { Results } from '../src/results.ts'

const wait = () => new Promise(resolve => setTimeout(resolve))

/** Every call of the API is answered by hand. */
type Answer = { give: (value: unknown) => void; fail: (why: unknown) => void }
let calls: Record<
    string,
    ({ query: Record<string, unknown>; signal: AbortSignal } & Answer)[]
>
const method = (name: string) =>
    vi.fn(
        (query: Record<string, unknown>, { signal }: { signal: AbortSignal }) =>
            new Promise((give, fail) => {
                calls[name] = [
                    ...(calls[name] ?? []),
                    { query, signal, give, fail },
                ]
            }),
    )
const client = {
    analytics: {
        getSummary: method('summary'),
        getCumulativePnl: method('curve'),
        getCalendar: method('calendar'),
        getBreakdown: method('breakdown'),
        listTrades: method('trades'),
    },
} as unknown as TradersPostClient
const last = (name: string) => {
    const call = calls[name]?.at(-1)
    if (call === undefined) {
        throw new Error(`${name} was not asked for.`)
    }

    return call
}
const page = (ids: string[], nextCursor: string | null = null) => ({
    data: ids.map(id => ({ id })),
    pagination: { limit: 50, hasMore: nextCursor !== null, nextCursor },
})

beforeEach(() => {
    calls = {}
})

test('everything but the calendar is of the filters', () => {
    const results = new Results(client)
    results.setMonth('2026-02')
    results.choose({ range: { from: '2026-01-05', to: '2026-01-09' } })
    results.choose({ symbol: 'AAPL', side: 'sell' })
    const filters = {
        startDate: '2026-01-05',
        endDate: '2026-01-09',
        symbols: 'AAPL',
        side: 'sell',
    }

    expect(last('summary').query).toEqual(filters)
    expect(last('curve').query).toEqual(filters)
    expect(last('breakdown').query).toEqual({ ...filters, groupBy: 'symbol' })
    expect(last('trades').query).toEqual({ ...filters, limit: 50 })
    expect(last('calendar').query).toEqual({
        ...filters,
        startDate: '2026-02-01',
        endDate: '2026-02-28',
    })
})

test('an answer that comes after another question is not shown', async () => {
    const results = new Results(client)
    const first = last('summary')
    results.choose({ symbol: 'AAPL' })
    expect(first.signal.aborted).toBe(true)
    last('summary').give('of AAPL')
    first.give('of everything')
    await wait()

    expect(results.summary).toEqual({
        state: 'ready',
        now: 'of AAPL',
        error: null,
    })
})

test('the old numbers stay while new ones are read, and go when those fail', async () => {
    const results = new Results(client)
    last('summary').give('old')
    await wait()
    results.choose({ symbol: 'AAPL' })
    expect(results.summary).toMatchObject({ state: 'loading', now: 'old' })
    last('summary').fail(new Error('No connection.'))
    await wait()

    expect(results.summary).toMatchObject({ state: 'failed', now: null })
    expect(results.isAvailable).toBe(true)
})

test('new trades are read without a sign of it, also when that fails', async () => {
    const results = new Results(client)
    last('summary').give('old')
    await wait()
    results.refresh()
    expect(results.summary.state).toBe('ready')
    last('summary').fail(new Error('No connection.'))
    await wait()
    expect(results.summary).toMatchObject({ state: 'ready', now: 'old' })
    results.refresh()
    last('summary').give('new')
    await wait()

    expect(results.summary.now).toBe('new')
})

test('an account without Analytics is told apart from what failed', async () => {
    const results = new Results(client)
    last('summary').fail(
        Object.assign(Object.create(ApiError.prototype), { status: 404 }),
    )
    await wait()

    expect(results.isAvailable).toBe(false)
})

test('trades are read page by page, and those of a day by themselves', async () => {
    const results = new Results(client)
    last('trades').give(page(['c', 'b'], 'next'))
    await wait()
    expect(results.hasMore).toBe(true)
    const more = results.more()
    expect(last('trades').query).toMatchObject({ cursor: 'next' })
    last('trades').give(page(['a']))
    await more
    expect(results.trades.now?.map(({ id }) => id)).toEqual(['c', 'b', 'a'])
    expect(results.hasMore).toBe(false)

    results.setDay('2026-01-05')
    expect(last('trades').query).toMatchObject({
        startDate: '2026-01-05',
        endDate: '2026-01-05',
    })
    expect(last('trades').query).not.toHaveProperty('cursor')
    expect(calls.summary).toHaveLength(1)
})

test('a group shows only its trades, when there is a filter for it', () => {
    const results = new Results(client)
    const group = { mode: null, tradeCount: 1, netPnl: '1', grossPnl: '1' }

    expect(results.chooseGroup({ ...group, key: null, name: null })).toBe(false)
    expect(
        results.chooseGroup({ ...group, key: 'MNQH2027', name: 'MNQH2027' }),
    ).toBe(true)
    expect(results.filters.symbol).toBe('MNQH2027')
})

test('the calendar starts with the month before while this one has no trades', async () => {
    vi.useFakeTimers({
        now: new Date('2026-03-01T12:00:00Z'),
        toFake: ['Date'],
    })
    try {
        const results = new Results(client)
        last('calendar').give({ periods: [] })
        await wait()
        expect(last('calendar').query).toMatchObject({
            startDate: '2026-02-01',
        })
        last('calendar').give({ periods: ['a day'] })
        await wait()
        expect(results.month).toBe('2026-02')
        expect(results.calendar.now).toEqual({ periods: ['a day'] })

        // Somebody who asks for an empty month gets it.
        results.setMonth('2026-03')
        last('calendar').give({ periods: [] })
        await wait()
        expect(results.month).toBe('2026-03')
        expect(results.calendar.now).toEqual({ periods: [] })
    } finally {
        vi.useRealTimers()
    }
})
