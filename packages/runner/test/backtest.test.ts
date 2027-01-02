import type { Instrument } from '@traderspost/accounts'
import { defineStrategy } from '@traderspost/engine'
import { cross, ema } from '@traderspost/engine/indicators'
import { type Mock, startMock } from '@traderspost/mock'
import { createClient, type TradersPostClient } from '@traderspost/sdk'
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import {
    Backtest,
    BarReader,
    feedFor,
    NoBarsError,
    type Plan,
    settingsOf,
} from '../src/index.ts'
import { inputText, noteTexts, testProblemText } from '../src/text.ts'

let mock: Mock
let client: TradersPostClient
beforeAll(async () => {
    mock = await startMock()
    client = createClient({ baseUrl: mock.url, token: mock.token })
})
afterAll(() => mock.close())

const AAPL: Instrument = { symbol: 'AAPL', assetClass: 'us_equity', about: '' }
const strategy = defineStrategy({
    name: 'Averages',
    inputs: {
        fast: { kind: 'number', default: 5, min: 1 },
        slowLength: { kind: 'number', default: 20, min: 1 },
    },
    start(desk) {
        const fast = ema(desk.inputs.fast)
        const slow = ema(desk.inputs.slowLength)
        const crossed = cross()

        return ({ close }) => {
            const went = crossed.next(fast.next(close), slow.next(close))
            if (went === 'up') {
                desk.orders.enter('long')
            } else if (went === 'down') {
                desk.orders.enter('short')
            }
        }
    },
})
const plan: Plan = {
    strategy,
    ticker: AAPL,
    account: null,
    timeframe: '1h',
    session: 'regular',
    from: '2026-03-02',
    to: '2026-08-31',
    inputs: {},
    settings: {},
}
const done = (one: Backtest) =>
    vi.waitFor(() => {
        if (one.state !== 'ready' && one.state !== 'failed') {
            throw new Error(one.state)
        }
    }, 10_000)

describe('a backtest', () => {
    test('has the same numbers as Analytics would have', async () => {
        const one = new Backtest(client, plan)
        await done(one)
        expect(one.error).toBeNull()
        const { result, results } = one
        if (result === null) {
            throw new Error('No result.')
        }
        expect(result.trades.length).toBeGreaterThan(20)
        await vi.waitFor(() =>
            expect(results.summary.now?.metrics.tradeCount).toBe(
                result.trades.length,
            ),
        )
        const metrics = results.summary.now?.metrics
        const net = result.trades.reduce((sum, trade) => sum + trade.net, 0)
        expect(Number(metrics?.netPnl)).toBeCloseTo(net, 1)
        expect(Number(metrics?.winRate)).toBeCloseTo(
            result.summary.winRate ?? 0,
            3,
        )
        expect(Number(metrics?.profitFactor)).toBeCloseTo(
            result.summary.profitFactor ?? 0,
            2,
        )
        expect(
            Number(results.curve.now?.points.at(-1)?.cumulativePnl),
        ).toBeCloseTo(net, 1)
        // The newest first, 50 at a time.
        expect(results.trades.now?.[0]?.id).toBe(String(result.trades.length))
        expect(results.trades.now?.length).toBe(
            Math.min(50, result.trades.length),
        )
        // The days are those of New York, and all of them in the range.
        const days = results.curve.now?.points.map(({ period }) => period) ?? []
        expect(days.every(day => day >= plan.from && day <= plan.to)).toBe(true)
        expect(result.from).toBeGreaterThan(
            Date.parse('2026-03-02T05:00:00Z') - 1,
        )
        one.close()
    })

    test('reads the bars once, whatever else is changed', async () => {
        const list = vi.spyOn(client.bars, 'listMarketData')
        const one = new Backtest(client, plan)
        await done(one)
        const calls = list.mock.calls.length
        const before = one.result?.summary.net
        one.setInput('fast', 8)
        one.setSettings({ commission: { perOrder: 5 } })
        await done(one)
        expect(one.result?.summary.net).not.toBe(before)
        expect(one.result?.inputs).toMatchObject({ fast: 8, slowLength: 20 })
        // Only what came since, which the newest page has.
        expect(
            list.mock.calls
                .slice(calls)
                .every(([asked]) => (asked.limit ?? 0) <= 3),
        ).toBe(true)
        one.change({ strategy })
        expect(one.plan).toMatchObject({ inputs: {}, settings: {} })
        list.mockRestore()
        one.close()
    })

    test('while an input is dragged, results appear', async () => {
        const one = new Backtest(client, plan)
        await done(one)
        const shown = new Set<unknown>()
        let fast = 3
        let runs = 0
        one.onChange(() => {
            shown.add(one.result)
            // Once in each run.
            if (one.state === 'running' && runs < shown.size && fast < 9) {
                runs = shown.size
                fast += 1
                one.setInput('fast', fast)
            }
        })
        one.setInput('fast', fast)
        await done(one)
        expect(one.result?.inputs.fast).toBe(9)
        expect(shown.size).toBeGreaterThan(3)
        one.close()
    })

    test('says what is wrong, and works again after it', async () => {
        const one = new Backtest(client, {
            ...plan,
            ticker: { ...AAPL, symbol: 'NONE' },
        })
        await done(one)
        expect(one.state).toBe('failed')
        expect(testProblemText(one.error)).toMatch(/does not have this symbol/)
        one.change({ ticker: AAPL })
        await done(one)
        expect(one.state).toBe('ready')
        one.close()
    })

    test('an error in the strategy is told', async () => {
        const broken = defineStrategy({
            name: 'Broken',
            start: () => () => {
                throw new Error('It has a mistake.')
            },
        })
        const one = new Backtest(client, { ...plan, strategy: broken })
        await done(one)
        expect(testProblemText(one.error)).toBe('It has a mistake.')
        one.close()
    })
})

test('the bars are closed ones, with some before the first day', async () => {
    const from = Date.now() - 20 * 86_400_000
    const parts: number[] = []
    const bars = await new BarReader(client).read(
        {
            ticker: AAPL,
            timeframe: '1h',
            session: 'regular',
            from,
            to: Infinity,
        },
        { onProgress: part => parts.push(part) },
    )
    expect(bars.filter(({ time }) => time < from)).toHaveLength(300)
    expect((bars.at(-1)?.time ?? 0) + 3_600_000).toBeLessThanOrEqual(Date.now())
    expect(parts.at(-1)).toBe(1)
})

test('futures need the bars of a broker, and trade in contracts', () => {
    const ticker: Instrument = {
        symbol: 'NQH2027',
        assetClass: 'futures',
        about: '',
    }
    expect(() => feedFor(ticker, null)).toThrow(NoBarsError)
    expect(settingsOf({ strategy, ticker, settings: {} })).toMatchObject({
        size: { quantity: 1 },
        margin: 0.1,
    })
    expect(
        settingsOf({ strategy, ticker, settings: { size: { quantity: 3 } } })
            .size,
    ).toEqual({ quantity: 3 })
})

test('the words', () => {
    expect(inputText('slowLength', { kind: 'switch', default: true })).toBe(
        'Slow length',
    )
    expect(
        noteTexts({
            trades: [],
            open: [],
            refusals: [
                { id: 'a', time: 0, reason: 'no quantity' },
                { id: 'a', time: 1, reason: 'no quantity' },
            ],
            isBroke: false,
            bars: 10,
        } as unknown as Parameters<typeof noteTexts>[0]),
    ).toEqual([
        'No trade in 10 bars.',
        '2 orders not filled, as the size came to less than one.',
    ])
})

test('before the first result there are no numbers, not even zeros', async () => {
    const one = new Backtest(client, plan)
    expect(one.results.filters.range).toEqual({
        from: plan.from,
        to: plan.to,
    })
    await new Promise(resolve => setTimeout(resolve))
    expect(one.results.summary.now).toBeNull()
    await done(one)
    await vi.waitFor(() =>
        expect(one.results.summary.now?.metrics.tradeCount).toBeGreaterThan(0),
    )
    one.close()
})
