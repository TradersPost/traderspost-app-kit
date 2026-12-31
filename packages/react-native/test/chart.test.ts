import type { LiveSource } from '@traderspost/accounts'
import { expect, test, vi } from 'vitest'
import { ChartHost } from '../src/host.ts'
import { clientOver, type Line, RemoteStream } from '../src/remote.ts'

const API = 'https://api.example.com'

/** The app and its chart, with what goes between them. */
function connected(answer = () => Response.json({ data: [] })) {
    const stop = vi.fn()
    const stream = {
        bars: vi.fn(() => stop),
        quotes: vi.fn(() => stop),
        trades: vi.fn(() => stop),
    }
    const fetched = vi.fn(async (_url: string, _init: RequestInit) => answer())
    const host = new ChartHost({
        stream: stream as unknown as LiveSource,
        api: API,
        token: async () => 'secret',
        fetch: fetched as unknown as typeof fetch,
    })
    const line: Line = {
        api: API,
        call: call => host.call(call),
        ask: async wish => host.ask(wish),
        leave: async id => host.leave(id),
        news: () => host.news(),
    }
    const remote = new RemoteStream(line, {
        charting: ['one'],
        trading: ['one'],
        quoting: ['one'],
    })

    return { stream, stop, fetched, host, line, remote }
}

test('the chart reads through the app, which adds the sign-in', async () => {
    const { line, fetched } = connected()
    await clientOver(line).tickers.list()
    const [url, init] = fetched.mock.calls[0] ?? []

    expect(String(url)).toMatch(/^https:\/\/api\.example\.com\//)
    expect(init?.headers).toEqual({ Authorization: 'Bearer secret' })
})

test('the chart can send no order, and the sign-in goes nowhere else', async () => {
    const { host, fetched } = connected()
    const call = { url: `${API}/v1/orders`, method: 'POST', body: '{}' }

    await expect(host.call(call)).rejects.toThrow(/only read/)
    await expect(
        host.call({
            url: 'https://api.example.com.evil.test/',
            method: 'GET',
            body: null,
        }),
    ).rejects.toThrow(/only read/)
    expect(fetched).not.toHaveBeenCalled()
})

test('what the stream says comes to the chart in order, with its dates', async () => {
    const { stream, remote } = connected()
    const quote = vi.fn()
    remote.quotes('one', ['AAPL'], quote, vi.fn())
    await vi.waitFor(() => expect(stream.quotes).toHaveBeenCalled())
    const [account, symbols, told] = stream.quotes.mock.calls[0] as unknown as [
        string,
        string[],
        (value: unknown) => void,
    ]
    const at = new Date()
    for (const last of [1, 2, 3]) {
        told({ last, at })
    }

    expect([account, symbols]).toEqual(['one', ['AAPL']])
    await vi.waitFor(() =>
        expect(quote.mock.calls).toEqual([
            [{ last: 1, at }],
            [{ last: 2, at }],
            [{ last: 3, at }],
        ]),
    )
})

test('what the chart stops looking at is stopped', async () => {
    const { stream, stop, remote, host } = connected()
    const leave = remote.trades('one', {} as never)
    remote.quotes(undefined, ['AAPL'], vi.fn(), vi.fn())
    await vi.waitFor(() => expect(stream.quotes).toHaveBeenCalled())
    leave()
    await vi.waitFor(() => expect(stop).toHaveBeenCalledTimes(1))
    host.end()

    expect(stop).toHaveBeenCalledTimes(2)
    expect(remote.quotesOf('one')).toBe('one')
    expect(remote.quotesOf('two')).toBeUndefined()
})
