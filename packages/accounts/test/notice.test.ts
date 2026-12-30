import { afterEach, expect, test, vi } from 'vitest'
import { Notice } from '../src/notice.ts'

afterEach(() => vi.useRealTimers())

test('goes by itself, and what went wrong stays', () => {
    vi.useFakeTimers()
    const notice = new Notice()
    notice.say('Order sent.')
    vi.advanceTimersByTime(9_000)
    notice.say('Not accepted.', true)
    vi.advanceTimersByTime(60_000)
    expect(notice).toMatchObject({ text: 'Not accepted.', isBad: true })

    notice.say('Order sent.')
    vi.advanceTimersByTime(10_000)
    expect(notice).toMatchObject({ text: '', isBad: false })
})
