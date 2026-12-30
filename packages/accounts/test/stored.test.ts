// @vitest-environment jsdom
import type { TradersPostClient } from '@traderspost/sdk'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { openServerStorage } from '../src/server-storage.ts'
import {
    browserStorage,
    onStored,
    readStored,
    setStorage,
    writeStored,
} from '../src/stored.ts'
import { Watchlist } from '../src/watchlist.ts'

const AAPL = { symbol: 'AAPL', assetClass: 'us_equity', about: '' } as const
const MSFT = { symbol: 'MSFT', assetClass: 'us_equity', about: '' } as const
const quotes = { quotes: () => () => {} }
const client = {} as TradersPostClient

beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
})
afterEach(() => {
    setStorage(browserStorage)
    vi.useRealTimers()
    vi.restoreAllMocks()
})

test('what is there already reads its own again when the app keeps it elsewhere', async () => {
    const list = new Watchlist(client, quotes, { start: [AAPL] })
    const save = vi.fn(async () => {})
    const storage = await openServerStorage({
        load: async () => ({ 'traderspost-watchlist': [MSFT] }),
        save,
    })
    setStorage(storage)
    expect(list.symbols).toEqual([MSFT])

    list.add(AAPL)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(save).toHaveBeenCalledExactlyOnceWith('traderspost-watchlist', [
        MSFT,
        AAPL,
    ])
    expect(localStorage).toHaveLength(0)

    // The next person has none yet.
    setStorage(browserStorage)
    expect(list.symbols).toEqual([AAPL])
})

test('changes close together are saved once, and the newest is always last', async () => {
    const saved: unknown[] = []
    let done = () => {}
    const storage = await openServerStorage({
        load: async () => ({}),
        save: (_key, value) => {
            saved.push(value)

            return new Promise<void>(resolve => {
                done = resolve
            })
        },
    })
    storage.write('a', 1)
    storage.write('a', 2)
    await vi.advanceTimersByTimeAsync(500)
    expect(saved).toEqual([2])

    storage.write('a', 3)
    await vi.advanceTimersByTimeAsync(5_000)
    expect(saved).toEqual([2])
    done()
    await vi.advanceTimersByTimeAsync(500)
    expect(saved).toEqual([2, 3])
    expect(storage.read('a')).toBe(3)
})

test('what could not be saved is saved later, and the app is told', async () => {
    const save = vi
        .fn()
        .mockRejectedValueOnce(new Error('away'))
        .mockResolvedValue(undefined)
    const onError = vi.fn()
    const storage = await openServerStorage({
        load: async () => ({}),
        save,
        onError,
    })
    storage.write('a', 1)
    await vi.advanceTimersByTimeAsync(500)
    expect(onError).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(save).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(120_000)
    expect(save).toHaveBeenCalledTimes(2)
})

test('it is saved at once when the person leaves the page', async () => {
    const save = vi.fn(async () => {})
    const storage = await openServerStorage({ load: async () => ({}), save })
    storage.write('a', 1)
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(save).toHaveBeenCalledOnce()
    await storage.close()
})

test('a change of another device is told, but not over one of this device', async () => {
    const storage = await openServerStorage({
        load: async () => ({}),
        save: async () => {},
    })
    setStorage(storage)
    const listener = vi.fn()
    const stop = onStored('a', listener)
    storage.receive('a', 1)
    expect(listener).toHaveBeenCalledOnce()
    expect(readStored('a')).toBe(1)

    writeStored('a', 2)
    storage.receive('a', 1)
    expect(readStored('a')).toBe(2)
    await storage.flush()
    stop()
    storage.receive('a', 3)
    expect(listener).toHaveBeenCalledOnce()
})

test('nothing is read when the server cannot be reached', async () => {
    await expect(
        openServerStorage({
            load: () => Promise.reject(new Error('away')),
            save: async () => {},
        }),
    ).rejects.toThrow('away')
})
