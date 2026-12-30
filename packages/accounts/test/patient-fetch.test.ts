import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { patientFetch } from '../src/patient-fetch.ts'

const answer = vi.fn<typeof fetch>()

beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', answer)
})
afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    answer.mockReset()
})

const tooFast = () =>
    new Response(null, { status: 429, headers: { 'Retry-After': '2' } })

test('reads again after the time the API asks for', async () => {
    answer.mockResolvedValueOnce(tooFast()).mockResolvedValue(new Response())
    const read = patientFetch('https://api.test/a')
    await vi.advanceTimersByTimeAsync(1_900)
    expect(answer).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(200)

    expect((await read).status).toBe(200)
})

test('gives up after three tries, with what came last', async () => {
    answer.mockImplementation(async () => tooFast())
    const read = patientFetch('https://api.test/a')
    await vi.runAllTimersAsync()

    expect((await read).status).toBe(429)
    expect(answer).toHaveBeenCalledTimes(3)
})

test.each(['POST', 'PATCH', 'DELETE'])(
    'never sends a %s again, also not without an answer',
    async method => {
        answer.mockRejectedValue(new TypeError('Failed to fetch'))
        await expect(
            patientFetch('https://api.test/a', { method }),
        ).rejects.toThrow('Failed to fetch')
        answer.mockResolvedValue(tooFast())
        await patientFetch(new Request('https://api.test/a', { method }))

        expect(answer).toHaveBeenCalledTimes(2)
    },
)
