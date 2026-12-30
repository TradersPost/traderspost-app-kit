import type { Order } from '@traderspost/sdk'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Account } from '../src/accounts.ts'
import { fillSignal } from '../src/signal-text.ts'
import { Signals } from '../src/signals.ts'
import { type AppStorage, browserStorage, setStorage } from '../src/stored.ts'

const speak = vi.fn()
const voice = { speaking: false, pending: false, speak }

beforeEach(() => {
    speak.mockClear()
    voice.speaking = false
    vi.stubGlobal('speechSynthesis', voice)
    vi.stubGlobal(
        'SpeechSynthesisUtterance',
        class {
            text: string
            constructor(text: string) {
                this.text = text
            }
        },
    )
    const kept = new Map<string, unknown>()
    setStorage({
        read: key => kept.get(key) ?? null,
        write: (key, value) => void kept.set(key, value),
        onChange: () => () => {},
    } satisfies AppStorage)
})
afterEach(() => {
    vi.unstubAllGlobals()
    setStorage(browserStorage)
})

const filled = (status: string) =>
    fillSignal(
        {
            side: 'buy',
            symbol: 'AAPL',
            assetClass: 'us_equity',
            averageFillPrice: '100',
            quantity: '10',
            filledQuantity: status === 'filled' ? '10' : '4',
            status,
            filledAt: null,
            canceledAt: null,
            expiredAt: null,
            replacedAt: null,
            failedAt: null,
        } as unknown as Order,
        4,
        { label: 'Paper' } as Account,
    )
const words = () => speak.mock.calls.map(([said]) => said.text)

test('says that an order filled only when the voice is on, and keeps that', () => {
    const signals = new Signals()
    signals.tell(filled('filled'))
    expect(words()).toEqual([])

    signals.setVoice(true)
    speak.mockClear()
    const again = new Signals()
    expect(again.hasVoice).toBe(true)
    again.tell(filled('filled'))
    expect(words()).toEqual(['Order filled'])
    again.tell({ kind: 'alert', title: 'AAPL rose to 100', text: '' })
    expect(words()).toHaveLength(1)
})

test('does not call a part of an order filled, and says one thing at a time', () => {
    const signals = new Signals()
    signals.setVoice(true)
    speak.mockClear()
    signals.tell(filled('partially_filled'))
    expect(words()).toEqual(['Order partly filled'])

    voice.speaking = true
    signals.tell(filled('filled'))
    expect(words()).toHaveLength(1)
})
