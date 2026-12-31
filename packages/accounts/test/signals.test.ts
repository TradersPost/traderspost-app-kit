import type { Order } from '@traderspost/sdk'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Account } from '../src/accounts.ts'
import { fillSignal } from '../src/signal-text.ts'
import { Signals } from '../src/signals.ts'
import {
    type AppStorage,
    browserStorage,
    setStorage,
    writeStored,
} from '../src/stored.ts'
import { VOICES } from '../src/voice.ts'

/** What was played: the length of the clip, which tells the words apart, and whether it was a note. */
const played: string[] = []
const clips = new Map<number, string>()

class Context {
    state = 'running'
    currentTime = 0
    destination = {}
    decodeAudioData = async (bytes: ArrayBuffer) => ({
        words: clips.get(bytes.byteLength),
    })
    createBufferSource = () => ({
        buffer: null as { words: string } | null,
        onended: null as (() => void) | null,
        connect() {},
        stop() {},
        start() {
            played.push(this.buffer?.words ?? '')
            ended = () => this.onended?.()
        },
    })
    createGain = () => ({
        gain: {
            setValueAtTime() {},
            linearRampToValueAtTime() {},
            exponentialRampToValueAtTime() {},
        },
        connect() {},
    })
    createOscillator = () => ({
        frequency: { value: 0 },
        connect() {},
        start: () => played.push('note'),
        stop() {},
    })
}
let ended: (() => void) | null = null

beforeEach(async () => {
    played.length = 0
    vi.stubGlobal('AudioContext', Context)
    for (const { load } of VOICES) {
        const { clips: said } = await load()
        for (const [words, clip] of Object.entries(said)) {
            clips.set(atob(clip).length, words)
        }
    }
    const kept = new Map<string, unknown>()
    setStorage({
        read: key => kept.get(key) ?? null,
        write: (key, value) => void kept.set(key, value),
        onChange: () => () => {},
    } satisfies AppStorage)
})
afterEach(() => {
    ended?.()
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
const heard = (all: string[]) => vi.waitFor(() => expect(played).toEqual(all))

test('says that an order filled in the voice that was chosen, and keeps that', async () => {
    const signals = new Signals()
    signals.tell(filled('filled'))
    await heard(['note', 'note'])

    signals.setVoice('emma')
    await heard(['note', 'note', 'Order filled'])
    ended?.()
    const again = new Signals()
    expect(again.voice).toBe('emma')
    again.tell(filled('partially_filled'))
    await heard(['note', 'note', 'Order filled', 'Order partly filled'])
})

test('says one thing at a time, and sounds an alert', async () => {
    const signals = new Signals()
    signals.setVoice('george')
    await heard(['Order filled'])
    signals.tell(filled('filled'))
    signals.tell({ kind: 'alert', title: 'AAPL rose to 100', text: '' })
    await heard(['Order filled', 'note', 'note', 'note', 'note'])
})

test('has a clip of its own for all that each voice says', async () => {
    const all = await Promise.all(VOICES.map(({ load }) => load()))
    const each = all.flatMap(({ clips: said }) => Object.values(said))
    expect(new Set(each).size).toBe(VOICES.length * 2)
})

test('ignores a voice that is not there any more', () => {
    writeStored('traderspost-signals', { voice: 'nobody' })
    expect(new Signals().voice).toBeNull()
})

test('an app can make the sounds itself', async () => {
    const heard: string[] = []
    const signals = new Signals({
        key: 'own-player',
        player: {
            chime: kind => heard.push(kind),
            say: async (voice, phrase) => {
                heard.push(`${voice}: ${phrase}`)
            },
            prepare: () => {},
        },
    })
    signals.tell({ kind: 'alert', title: 'AAPL rose to 350.00', text: '' })
    signals.setVoice('emma')
    signals.tell({
        kind: 'fill',
        title: 'Bought 5 AAPL',
        text: '',
        spoken: 'Order filled',
    })
    await Promise.resolve()

    expect(heard).toEqual(['alert', 'emma: Order filled', 'emma: Order filled'])
})
