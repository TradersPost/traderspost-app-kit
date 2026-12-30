// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { patientFetch } from '../src/patient-fetch.ts'

const API = 'https://api.test/v1'
const answer = vi.fn<typeof fetch>()
const say = (body: unknown, status = 200) =>
    answer.mockImplementation(async () => Response.json(body, { status }))
const read = async (path: string) => (await patientFetch(API + path)).json()

beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', answer)
    say({ data: [{ name: 'ES' }] })
})
afterEach(() => {
    localStorage.clear()
    answer.mockReset()
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

test.each([
    '/brokers/one/capabilities?asset_class=crypto',
    '/tickers?query=ES&limit=5',
])('asks for %s again only after half a day', async path => {
    const first = await read(path)
    vi.advanceTimersByTime(11 * 3_600_000)
    expect(await read(path)).toEqual(first)
    expect(answer).toHaveBeenCalledOnce()

    vi.advanceTimersByTime(2 * 3_600_000)
    await read(path)
    expect(answer).toHaveBeenCalledTimes(2)
})

test('another question gets another answer', async () => {
    await read('/tickers?query=ES')
    await read('/tickers?query=NQ')

    expect(answer).toHaveBeenCalledTimes(2)
})

test.each([
    '/connection-accounts?limit=100',
    '/connection-accounts/one/positions',
    '/connection-accounts/one/orders?status=open',
    '/connection-accounts/one/broker-account',
    '/connection-accounts/one/quote?symbol=ES',
    '/connection-accounts/one/bars?symbol=ES',
])('never keeps %s', async path => {
    await read(path)
    await read(path)

    expect(answer).toHaveBeenCalledTimes(2)
    expect(localStorage).toHaveLength(0)
})

test('keeps no failure and nothing that is empty', async () => {
    say({ code: 'broken' }, 500)
    await read('/tickers?query=ES')
    say({ data: [] })
    await read('/tickers?query=ES')
    await read('/tickers?query=ES')

    expect(answer).toHaveBeenCalledTimes(3)
})

test('goes on when the browser keeps nothing', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('full', 'QuotaExceededError')
    })
    await read('/tickers?query=ES')

    expect(await read('/tickers?query=ES')).toEqual({ data: [{ name: 'ES' }] })
    expect(answer).toHaveBeenCalledTimes(2)
    vi.restoreAllMocks()
})

test('does not keep more and more, and leaves the rest of the app alone', async () => {
    localStorage.setItem('mine', 'stays')
    for (let i = 0; i < 230; i++) {
        await read(`/tickers?query=${i}`)
    }

    expect(localStorage).toHaveLength(201)
    expect(localStorage.getItem('mine')).toBe('stays')
})
