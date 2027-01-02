import { Worker } from 'node:worker_threads'
import { afterAll, expect, test, vi } from 'vitest'
import {
    type Asked,
    backtest,
    insideOf,
    luckInPieces,
    luckOf,
    search,
    Workers,
    walkForward,
} from '../src/index.ts'
import { averages, broken } from './averages.ts'
import { walk } from './bars.ts'

const make = vi.fn(() => new Worker(new URL('./worker.ts', import.meta.url)))
const workers = new Workers(make, { count: 3 })
afterAll(() => workers.close())

const bars = walk(3_000)
const asked: Asked = {
    strategy: averages,
    bars,
    instrument: { symbol: 'TEST' },
    from: bars[200]?.time ?? 0,
}
const space = { fast: { from: 2, to: 9, step: 1 }, slow: [15, 20, 30] }

test.each(['all', 'random', 'smart'] as const)(
    'workers find the same as the page, in the same order, when %s are tried',
    async way => {
        // Many are as good as each other, and the order they are done in is never the same.
        const options = { space, way, tries: 24, goal: 'winRate' as const }
        const before = make.mock.calls.length
        const told = vi.fn()
        const found = await search(asked, {
            ...options,
            workers,
            onTried: told,
        })
        expect(found).toEqual(await search(asked, options))
        expect(told).toHaveBeenCalledTimes(found.length)
        // They stay for the next search.
        expect(make.mock.calls.length).toBe(way === 'all' ? 3 : before)
    },
)

test('workers give the whole result to a score of your own', async () => {
    const options = {
        space,
        goal: ({ equity, trades }: { equity: object[]; trades: object[] }) =>
            equity.length - trades.length,
    }
    expect(await search(asked, { ...options, workers })).toEqual(
        await search(asked, options),
    )
})

test('workers know the bars inside of a bar, and several symbols', async () => {
    const small = bars.flatMap(({ time, open, high, low, close }) => [
        { time, open, high, low: Math.min(open, close), close: high },
        { time: time + 60_000, open: high, high, low, close },
    ])
    const fine = { ...asked, inside: insideOf(bars, small) }
    expect(await search(fine, { space, workers })).toEqual(
        await search(fine, { space }),
    )
    const several = {
        ...asked,
        members: [1, 2, 3].map(seed => ({
            instrument: { symbol: `T${seed}` },
            bars: walk(500, seed),
        })),
    }
    const found = await search(several, { space, workers })
    expect(found).toEqual(await search(several, { space }))
    expect(found[0]?.summary).not.toEqual(
        (await search(asked, { space }))[0]?.summary,
    )
})

test('another strategy of the same name runs in the page', async () => {
    const own = { ...asked, strategy: broken }
    const found = await search(own, { space, workers })
    expect(found).toEqual(await search(own, { space }))
    expect(found[0]?.summary.trades).toBeGreaterThan(0)
})

test('a walk forward is the same with workers', async () => {
    const options = { space, windows: 3 }
    expect(await walkForward(asked, { ...options, workers })).toEqual(
        await walkForward(asked, options),
    )
})

test('a search with workers can be stopped', async () => {
    const stop = new AbortController()
    await expect(
        search(asked, {
            space,
            workers,
            signal: stop.signal,
            onTried: () => stop.abort(),
        }),
    ).rejects.toThrow()
})

test('a worker that does not start is no problem', async () => {
    const none = new Workers(
        () => new Worker(new URL('./no-such-file.ts', import.meta.url)),
        { count: 2 },
    )
    expect(await search(asked, { space, workers: none })).toEqual(
        await search(asked, { space }),
    )
    none.close()
})

test.each([{}, { draw: 'order' as const, missed: 0.2, runs: 101, seed: 7 }])(
    'the luck is the same in parts',
    async options => {
        const result = backtest(averages, bars, asked)
        const luck = luckOf(result, options)
        expect(luck?.runs).toBe(options.runs ?? 1_000)
        expect(await workers.luck(result, options)).toEqual(luck)
        expect(await luckInPieces(result, options)).toEqual(luck)
    },
)
