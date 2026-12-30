import type { LiveStream } from '@traderspost/accounts'
import type { TradersPostClient } from '@traderspost/sdk'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { providerOf } from '../src/provider.ts'

const list = vi.fn()
const client = { bars: { list } } as unknown as TradersPostClient

const PAGE = {
    data: [
        {
            time: new Date(0),
            open: '1',
            high: '1',
            low: '1',
            close: '1',
            volume: null,
        },
    ],
    olderEnd: null,
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

test('a read that ends after its symbol was left gives no price', async () => {
    let answer = (_: typeof PAGE) => {}
    list.mockImplementation(
        () =>
            new Promise(resolve => {
                answer = resolve
            }),
    )
    const onBar = vi.fn()
    const drawn = vi.fn()
    const provider = providerOf(
        client,
        { charting: new Set() } as unknown as LiveStream,
        { name: 'one', label: 'Broker', account: 'one' },
        'regular',
        {
            onBar,
            onLink: () => {},
            onFailure: () => {},
            patience: () => null,
            assetClassOf: () => undefined,
        },
    )
    const stop = provider.subscribe?.('AAPL', '5', drawn)

    await vi.advanceTimersByTimeAsync(5_000)
    answer(PAGE)
    await vi.advanceTimersByTimeAsync(0)
    expect(onBar).toHaveBeenCalledOnce()

    await vi.advanceTimersByTimeAsync(5_000)
    stop?.()
    answer(PAGE)
    await vi.advanceTimersByTimeAsync(0)
    expect(onBar).toHaveBeenCalledOnce()
    expect(drawn).toHaveBeenCalledOnce()
})

const MINUTE = 60_000

/** A provider of a feed with a bar for each minute until now, and the reads of it. */
function openFeed(isStreamed = true) {
    let minutes = 1_000
    list.mockReset().mockImplementation(async ({ limit, end }) => {
        const last = end === undefined ? minutes : Date.parse(end) / MINUTE
        const first = Math.max(0, last - limit)

        return {
            data: Array.from({ length: last - first }, (_, i) => ({
                ...PAGE.data[0],
                time: new Date((first + i) * MINUTE),
            })),
            olderEnd: first === 0 ? null : new Date(first * MINUTE),
        }
    })
    const onFailure = vi.fn()
    const provider = providerOf(
        client,
        {
            charting: new Set(isStreamed ? ['one'] : []),
            bars: () => () => {},
        } as unknown as LiveStream,
        { name: 'one', label: 'Broker', account: 'one' },
        'regular',
        {
            onBar: () => {},
            onLink: () => {},
            onFailure,
            patience: () => null,
            assetClassOf: () => undefined,
        },
    )

    return {
        provider,
        onFailure,
        pass: (count: number) => {
            minutes += count
        },
        limits: () => list.mock.calls.map(([{ limit }]) => limit),
    }
}

test('going back to a timeframe reads only what was missed', async () => {
    const { provider, pass, limits } = openFeed()
    await provider.getBars('AAPL', '1', { limit: 500 })
    provider.subscribe?.('AAPL', '1', () => {})?.()
    pass(2)
    const bars = await provider.getBars('AAPL', '1', { from: 600 * MINUTE })

    expect(limits()).toEqual([500, 3])
    expect(bars.map(({ time }) => time / MINUTE)).toEqual(
        Array.from({ length: 402 }, (_, i) => 600 + i),
    )
})

test('says so when it cannot catch up, as for a chart without bars', async () => {
    const { provider, onFailure } = openFeed()
    await provider.getBars('AAPL', '1', { limit: 500 })
    provider.subscribe?.('AAPL', '1', () => {})?.()
    list.mockRejectedValueOnce(new Error('away'))
    await expect(provider.getBars('AAPL', '1', { limit: 500 })).rejects.toThrow(
        'away',
    )

    expect(onFailure).toHaveBeenCalledOnce()
})

test('reads no bars again and again for a page nobody looks at', async () => {
    const { provider, limits } = openFeed(false)
    const page = { hidden: true }
    vi.stubGlobal('document', page)
    const stop = provider.subscribe?.('AAPL', '1', () => {})
    await vi.advanceTimersByTimeAsync(60_000)
    expect(limits()).toEqual([])
    page.hidden = false
    await vi.advanceTimersByTimeAsync(5_000)
    expect(limits()).toEqual([3])
    stop?.()
    vi.unstubAllGlobals()
})
