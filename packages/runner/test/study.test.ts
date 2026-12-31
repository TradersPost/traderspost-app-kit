import type { Instrument } from '@traderspost/accounts'
import { defineStrategy, luckOf } from '@traderspost/engine'
import { ema } from '@traderspost/engine/indicators'
import { type Mock, startMock } from '@traderspost/mock'
import { createClient, type TradersPostClient } from '@traderspost/sdk'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import { Backtest, finerOf, type Plan, Study } from '../src/index.ts'
import {
    accountRows,
    findingTexts,
    forwardTestText,
    luckText,
    noteTexts,
    tradeRows,
    tradesCsv,
} from '../src/text.ts'

let mock: Mock
let client: TradersPostClient
beforeAll(async () => {
    mock = await startMock()
    client = createClient({ baseUrl: mock.url, token: mock.token })
})
afterAll(() => mock.close())

const stock = (symbol: string): Instrument => ({
    symbol,
    assetClass: 'us_equity',
    about: '',
})
const strategy = defineStrategy({
    name: 'Averages',
    inputs: {
        fast: { kind: 'number', default: 5, min: 1 },
        slow: { kind: 'number', default: 20, min: 1 },
    },
    settings: { size: { percentOfEquity: 40 } },
    start(desk) {
        const fast = ema(desk.inputs.fast)
        const slow = ema(desk.inputs.slow)

        return ({ close }) => {
            const [quick, calm] = [fast.next(close), slow.next(close)]
            if (quick > calm && desk.position.side === null) {
                desk.orders.enter('long', { stopLoss: { percent: 1 } })
            } else if (quick < calm) {
                desk.orders.close()
            }
        }
    },
})
const plan: Plan = {
    strategy,
    ticker: stock('AAPL'),
    account: null,
    timeframe: '1h',
    session: 'regular',
    from: '2026-03-02',
    to: '2026-08-31',
    inputs: {},
    settings: {},
}
const tested = async (change: Partial<Plan> = {}) => {
    const one = new Backtest(client, { ...plan, ...change })
    await vi.waitFor(() => {
        if (one.state !== 'ready') {
            throw one.error ?? new Error(one.state)
        }
    }, 10_000)
    const { result, measures } = one
    if (result === null || measures === null) {
        throw new Error('No result.')
    }

    return { one, result, measures }
}

test('smaller bars tell how the price moved', async () => {
    const { result } = await tested({ from: '2026-08-03' })
    expect(result.detail).toBe(0)
    expect(noteTexts(result).join()).toContain('is guessed')
    const fine = await tested({ from: '2026-08-03', isFine: true })
    expect(fine.result.detail).toBeGreaterThan(0.9)
    expect(finerOf({ ...plan, timeframe: '1d' })).toBe('30m')
    expect(
        finerOf({
            ...plan,
            ticker: { symbol: 'NQH2027', assetClass: 'futures', about: '' },
            timeframe: '1d',
        }),
    ).toBeNull()
})

test('several symbols are one account, and Analytics has a group for each', async () => {
    const { one, result } = await tested({ others: [stock('MSFT')] })
    expect(new Set(result.trades.map(({ symbol }) => symbol))).toEqual(
        new Set(['AAPL', 'MSFT']),
    )
    expect(tradesCsv(result)).toContain('\r\nMSFT,long,')
    const { trades } = one.results
    await vi.waitFor(() => expect(trades.now).toBeDefined())
    expect(new Set(trades.now?.map(({ symbol }) => symbol)).size).toBe(2)
    const study = new Study(one)
    await study.search({ space: { fast: [3, 5] } })
    expect(study.tried).toHaveLength(2)
    expect(
        study.tried.find(({ inputs }) => inputs.fast === 5)?.summary.net,
    ).toBe(result.summary.net)
    await study.walk({ space: { fast: [3, 5] } })
    expect(String(study.error)).toContain('one symbol only')
})

test('a study finds inputs, and forgets them with other bars', async () => {
    const { one, result } = await tested()
    const study = new Study(one)
    await study.search({ space: { fast: [3, 5, 8], slow: [20, 30] } })
    expect(study.error).toBeNull()
    expect(study.tried).toHaveLength(6)
    expect(
        study.tried.find(
            ({ inputs }) => inputs.fast === 5 && inputs.slow === 20,
        )?.summary,
    ).toEqual(result.summary)
    await study.walk({ space: { fast: [3, 5] }, windows: 3 })
    expect(study.forward?.windows).toHaveLength(3)
    await study.inspect()
    expect(study.findings).toMatchObject({
        isRepeatable: true,
        seesAhead: null,
    })
    const [best] = study.tried
    study.use(best?.inputs ?? {})
    expect(study.tried).toHaveLength(6)
    expect(one.inputs).toEqual(best?.inputs)
    one.setSettings({ slippage: 3 })
    expect(study.tried).toEqual([])
    expect(study.forward).toBeNull()
    study.close()
    one.close()
})

test('stopping it leaves no error', async () => {
    const { one } = await tested()
    const study = new Study(one)
    const run = study.search({
        space: { fast: { from: 1, to: 60, step: 1 }, slow: [20, 30, 40] },
    })
    expect(study.state).toBe('running')
    study.stop()
    await run
    expect(study).toMatchObject({ state: 'idle', error: null, tried: [] })
})

test('says it in words', async () => {
    const { result, measures } = await tested()
    const [net] = tradeRows(measures)
    expect(net?.values[0]).toBe(net?.values[1])
    expect(net?.values[2]).toBe('$0.00')
    const texts = accountRows(measures, result).flatMap(({ values }) => values)
    expect(texts.join()).not.toMatch(/NaN|undefined|null|Infinity/)
    const luck = luckOf(result)
    expect(luck && luckText(luck)).toMatch(/drawn again 1,000 times/)
    expect(
        findingTexts({
            isRepeatable: true,
            seesAhead: Date.parse('2026-05-01'),
            needsWarmUp: true,
        }),
    ).toHaveLength(2)
    expect(forwardTestText({ windows: [], result, efficiency: 0.2 })).toContain(
        'fit the past too well',
    )
    const named = {
        ...result,
        trades: result.trades
            .slice(0, 1)
            .map(trade => ({ ...trade, symbol: '=1+1,"x"' })),
    }
    expect(tradesCsv(named)).toContain('"\'=1+1,""x""",long')
})
