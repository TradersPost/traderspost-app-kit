import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Account } from '@traderspost/accounts'
import type {
    BarList,
    BarsListMarketDataRequest,
    TradersPostClient,
} from '@traderspost/sdk'
import { RateLimitError } from '@traderspost/sdk'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { BarReader, type BarStore, type KeptBars } from '../src/index.ts'
import { FileBars } from '../src/node.ts'
import { TooManyBarsError } from '../src/shelf.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const NOW = Date.UTC(2026, 5, 10, 14, 30)
const ticker = { symbol: 'BTCUSD', assetClass: 'crypto', about: '' } as const

/** A market that is always open, with one bar an hour, or another step, and a price that is the number of the hour. */
function market({
    first = 0,
    step = HOUR,
}: {
    first?: number
    step?: number
} = {}) {
    const state = { scale: 1, corrected: new Map<number, number>() }
    const asked: BarsListMarketDataRequest[] = []
    let busy = 0
    let most = 0
    const answer = async (
        request: BarsListMarketDataRequest,
    ): Promise<BarList> => {
        asked.push(request)
        busy += 1
        most = Math.max(most, busy)
        await new Promise(resolve => setTimeout(resolve, 1))
        busy -= 1
        const { limit = 500 } = request
        const end = Math.min(
            request.end === undefined ? Infinity : Date.parse(request.end),
            Date.now() + 1,
        )
        const start = Math.max(
            first,
            request.start === undefined ? 0 : Date.parse(request.start),
        )
        const times: number[] = []
        for (
            let time = (Math.ceil(end / step) - 1) * step;
            time >= start && times.length < limit;
            time -= step
        ) {
            times.unshift(time)
        }
        const older = (times[0] ?? 0) - step >= start && times.length > 0

        return {
            symbol: 'BTCUSD',
            assetClass: 'crypto',
            timeframe: '1h',
            session: 'continuous',
            data: times.map(time => {
                const price = String(
                    (state.corrected.get(time) ?? time / HOUR) * state.scale,
                )

                return {
                    time: new Date(time),
                    open: price,
                    high: price,
                    low: price,
                    close: price,
                    volume: '1',
                }
            }),
            olderEnd: older ? new Date(times[0] ?? 0) : null,
        } as BarList
    }
    const listMarketData = vi.fn(answer)
    const client = {
        bars: {
            listMarketData,
            list: ({ id: _, ...rest }: { id: string }) =>
                answer({ source: 'traderspost', ...rest } as never),
        },
    } as unknown as TradersPostClient

    return {
        client,
        state,
        asked,
        listMarketData,
        get most() {
            return most
        },
    }
}

class Shelves implements BarStore {
    kept = new Map<string, KeptBars>()
    read = vi.fn(async (key: string) => this.kept.get(key) ?? null)
    write = vi.fn(async (key: string, kept: KeptBars) => {
        this.kept.set(key, structuredClone(kept))
    })
    remove = vi.fn(async (key: string) => {
        this.kept.delete(key)
    })
    clear = async () => this.kept.clear()
}

const wanted = (from: number, to = NOW) => ({
    ticker,
    timeframe: '1h' as const,
    session: 'regular' as const,
    from,
    to,
})
const hoursOf = (from: number, to: number) =>
    Array.from(
        { length: (to - from) / HOUR },
        (_, index) => from + index * HOUR,
    )

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW })
})
afterEach(() => {
    vi.useRealTimers()
})

test('many pages are read side by side, and come out in order', async () => {
    const source = market()
    const from = Date.UTC(2020, 0, 1)
    const progress: number[] = []
    const bars = await new BarReader(source.client).read(wanted(from), {
        onProgress: part => progress.push(part),
    })
    expect(bars.map(({ time }) => time)).toEqual(
        // The one of 14:00 is still forming.
        hoursOf(from - 300 * HOUR, Date.UTC(2026, 5, 10, 14)),
    )
    expect(bars.every(({ time, close }) => close === time / HOUR)).toBe(true)
    expect(source.most).toBe(6)
    // 56,500 bars are 29 pages that are not quite full, and one before.
    expect(source.asked.length).toBe(31)
    expect(progress.at(-1)).toBe(1)
    expect(progress).toEqual(progress.toSorted((a, b) => a - b))
})

test('only what is missing is read', async () => {
    const source = market()
    const reader = new BarReader(source.client)
    const from = Date.UTC(2026, 0, 1)
    await reader.read(wanted(from, Date.UTC(2026, 2, 1)))
    const count = source.asked.length
    const inside = await reader.read(
        wanted(Date.UTC(2026, 1, 1), Date.UTC(2026, 2, 1)),
    )
    expect(inside).toHaveLength(300 + 28 * 24)
    expect(source.asked.length).toBe(count)

    const longer = await reader.read(wanted(from))
    expect(longer.map(({ time }) => time)).toEqual(
        hoursOf(from - 300 * HOUR, Date.UTC(2026, 5, 10, 14)),
    )
    expect(Date.parse(source.asked[count]?.start ?? '')).toBeGreaterThan(
        Date.UTC(2026, 1, 27),
    )

    // Nobody asks again within a minute, and later only for the new ones.
    const before = source.asked.length
    await reader.read(wanted(from))
    expect(source.asked.length).toBe(before)
    vi.setSystemTime(NOW + HOUR)
    const later = await reader.read(wanted(from, NOW + HOUR))
    expect(later.length).toBe(longer.length + 1)
    expect(source.asked.length).toBe(before + 1)
})

test('after a split everything is read again', async () => {
    const source = market()
    const reader = new BarReader(source.client)
    const from = Date.UTC(2026, 3, 1)
    await reader.read(wanted(from))
    source.state.scale = 0.5
    vi.setSystemTime(NOW + HOUR)
    const bars = await reader.read(wanted(from, NOW + HOUR))
    expect(bars.every(({ time, close }) => close === time / HOUR / 2)).toBe(
        true,
    )
})

test('after a split the bars of the last days are read again too', async () => {
    const source = market({ step: MINUTE })
    const reader = new BarReader(source.client)
    await reader.read({
        ...wanted(NOW - DAY),
        timeframe: '1m',
    })
    source.state.scale = 0.5
    vi.setSystemTime(NOW + 13 * HOUR)
    // Nothing newer is asked for, only older ones.
    const bars = await reader.read({
        ...wanted(NOW - 2 * DAY, NOW - HOUR),
        timeframe: '1m',
    })
    expect(bars.every(({ time, close }) => close === time / HOUR / 2)).toBe(
        true,
    )
})

test('a symbol that is not that old stops early', async () => {
    const first = Date.UTC(2026, 4, 1)
    const source = market({ first })
    const bars = await new BarReader(source.client).read(
        wanted(Date.UTC(2000, 0, 1)),
    )
    expect(bars[0]?.time).toBe(first)
    expect(source.asked.length).toBeLessThan(20)
})

test('what was read before it was stopped is kept, without a gap', async () => {
    const source = market()
    const reader = new BarReader(source.client)
    const stop = new AbortController()
    const from = Date.UTC(2020, 0, 1)
    const first = reader.read(wanted(from), {
        signal: stop.signal,
        onProgress: part => {
            if (part > 0.4) {
                stop.abort()
            }
        },
    })
    await expect(first).rejects.toThrow()
    await new Promise(resolve => setTimeout(resolve, 20))
    const before = source.asked.length
    const bars = await reader.read(wanted(from))
    expect(bars.map(({ time }) => time)).toEqual(
        hoursOf(from - 300 * HOUR, Date.UTC(2026, 5, 10, 14)),
    )
    expect(source.asked.length - before).toBeLessThan(21)
})

test('a page that fails leaves no gap', async () => {
    const source = market()
    const reader = new BarReader(source.client)
    const from = Date.UTC(2020, 0, 1)
    const { length } = source.asked
    source.listMarketData.mockImplementationOnce(async () => {
        throw new Error('Offline.')
    })
    await expect(reader.read(wanted(from))).rejects.toThrow('Offline.')
    expect(length).toBe(0)
    const bars = await reader.read(wanted(from))
    expect(bars.map(({ time }) => time)).toEqual(
        hoursOf(from - 300 * HOUR, Date.UTC(2026, 5, 10, 14)),
    )
})

test('it waits as long as the API says', async () => {
    const source = market()
    source.listMarketData.mockImplementationOnce(async () => {
        throw new RateLimitError('Too many.', { status: 429, retryAfter: 1 })
    })
    vi.useRealTimers()
    const since = Date.now()
    const bars = await new BarReader(source.client).read(
        wanted(Date.UTC(2026, 4, 1)),
    )
    expect(bars.length).toBeGreaterThan(300)
    expect(Date.now() - since).toBeGreaterThanOrEqual(900)
})

test('a broker is asked for fewer bars', async () => {
    const source = market()
    const account = { feeds: [{ name: 'x', account: 'a', label: '' }] }
    await expect(
        new BarReader(source.client).read(
            {
                ...wanted(Date.UTC(2000, 0, 1)),
                ticker: { symbol: 'ESM2026', assetClass: 'futures', about: '' },
            },
            { account: account as unknown as Account },
        ),
    ).rejects.toThrow(TooManyBarsError)
    // It says so at once.
    expect(source.asked.length).toBe(1)
})

test('kept bars are used the next time, once they were compared', async () => {
    const source = market()
    const store = new Shelves()
    const from = Date.UTC(2022, 0, 1)
    const reader = () => new BarReader(source.client, { store })
    const first = await reader().read(wanted(from))
    await vi.waitFor(() => expect(store.write).toHaveBeenCalledOnce())
    const [kept] = store.kept.values()
    // Those of the last days can still change.
    expect(kept?.bars.times.at(-1)).toBeLessThan(NOW - 3 * DAY)

    const count = source.asked.length
    expect(await reader().read(wanted(from))).toEqual(first)
    // Two to compare, and the newest.
    expect(source.asked.length - count).toBe(3)

    // A split.
    source.state.scale = 0.5
    const after = await reader().read(wanted(from))
    expect(after.every(({ time, close }) => close === time / HOUR / 2)).toBe(
        true,
    )
    await vi.waitFor(() =>
        expect([...store.kept.values()][0]?.bars.closes.at(-1)).toBe(
            (kept?.bars.closes.at(-1) ?? 0) / 2,
        ),
    )
})

test('a corrected bar brings a new download', async () => {
    const source = market()
    const store = new Shelves()
    const from = Date.UTC(2026, 4, 1)
    const reader = () => new BarReader(source.client, { store })
    await reader().read(wanted(from))
    await vi.waitFor(() => expect(store.write).toHaveBeenCalledOnce())
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    const hour = NOW - (NOW % HOUR) - 20 * DAY
    source.state.corrected.set(hour, 1)
    const bars = await reader().read(wanted(from))
    expect(bars.find(({ time }) => time === hour)?.close).toBe(1)
    expect(store.remove).toHaveBeenCalledOnce()
    vi.mocked(Math.random).mockRestore()
})

test('after a month they are read again, whatever they say', async () => {
    const source = market()
    const store = new Shelves()
    const from = Date.UTC(2026, 3, 1)
    const reader = () => new BarReader(source.client, { store })
    await reader().read(wanted(from))
    await vi.waitFor(() => expect(store.write).toHaveBeenCalledOnce())
    vi.setSystemTime(NOW + 31 * DAY)
    await reader().read(wanted(from, NOW + 31 * DAY))
    expect(store.remove).toHaveBeenCalledOnce()
})

test('a store that does not work is no problem', async () => {
    const source = market()
    const fail = async () => {
        throw new Error('No room.')
    }
    const store = { read: fail, write: fail, remove: fail, clear: fail }
    const bars = await new BarReader(source.client, { store }).read(
        wanted(Date.UTC(2026, 3, 1)),
    )
    expect(bars.length).toBeGreaterThan(1_000)
})

test('a file keeps them for one person', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'bars-'))
    const store = new FileBars(join(folder, 'me'))
    expect(await store.read('a')).toBeNull()
    await store.clear()
    const kept: KeptBars = {
        bars: {
            times: new Float64Array([1, 2]),
            opens: new Float64Array([1, 2]),
            highs: new Float64Array([1, 2]),
            lows: new Float64Array([1, 2]),
            closes: new Float64Array([1, 2]),
            volumes: new Float64Array([1, Number.NaN]),
        },
        from: 0,
        isFirst: true,
        readAt: 5,
    }
    await store.write('a', kept)
    await store.write('b', kept)
    expect(await store.read('a')).toEqual(kept)
    // Two tests in one program can write the same bars at the same time.
    const many = new Float64Array(200_000).fill(3)
    const long = { ...kept, bars: { ...kept.bars, times: many } }
    const other = new FileBars(join(folder, 'me'))
    await Promise.all([store.write('a', long), other.write('a', kept)])
    expect([long, kept]).toContainEqual(await store.read('a'))
    expect(await readdir(join(folder, 'me'))).toHaveLength(2)
    await store.remove('a')
    expect(await store.read('a')).toBeNull()
    await store.clear()
    expect(await readdir(join(folder, 'me'))).toEqual([])
    await rm(folder, { recursive: true })
})
