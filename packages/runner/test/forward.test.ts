import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Instrument, Link, LiveSource } from '@traderspost/accounts'
import { backtest, defineStrategy } from '@traderspost/engine'
import {
    APIConnectionError,
    createClient,
    type StreamBar,
    type TradersPostClient,
    ValidationError,
} from '@traderspost/sdk'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import {
    Forward,
    type ForwardPlan,
    type Journal,
    LiveMoneyError,
    MemoryJournal,
    OtherRunError,
    TargetError,
} from '../src/index.ts'
import { FileJournal, InUseError } from '../src/node.ts'
import { askedFor } from '../src/signals.ts'
import { shortened, wayTo } from '../src/way.ts'

const MINUTE = 60_000
const START = Date.UTC(2026, 2, 3, 15)
const AAPL: Instrument = { symbol: 'AAPL', assetClass: 'us_equity', about: '' }

interface Candle {
    time: number
    open: number
    high: number
    low: number
    close: number
}
const candle = (
    minute: number,
    [open, high, low, close]: [number, number, number, number],
): Candle => ({ time: START + minute * MINUTE, open, high, low, close })
const flat = (minute: number, price = 100) =>
    candle(minute, [price, price, price, price])

/** An API with bars that the test decides, and a strategy that takes signals. */
class Desk {
    past: Candle[] = Array.from({ length: 5 }, (_, index) => flat(index - 5))
    sent: { payload: Record<string, unknown>; key: string | undefined }[] = []
    modes = ['paper']
    answer = async () => ({ signalId: `signal-${this.sent.length}` })
    onLink: (link: Link) => void = () => {}
    onBar: (bar: StreamBar) => void = () => {}
    client: TradersPostClient = createClient({ token: 'x' })

    constructor() {
        const { bars, signals, tickers } = this.client
        vi.spyOn(bars, 'listMarketData').mockImplementation(
            async (asked: {
                limit?: number | undefined
                end?: string | undefined
            }) => {
                const end = Date.parse(asked.end ?? '') || Infinity
                const before = this.past.filter(({ time }) => time < end)
                const data = before.slice(-(asked.limit ?? 500))
                const [first] = data

                return {
                    data: data.map(bar => ({
                        ...bar,
                        time: new Date(bar.time),
                        volume: '1',
                    })),
                    olderEnd:
                        first === undefined || data.length === before.length
                            ? null
                            : new Date(first.time),
                } as never
            },
        )
        vi.spyOn(tickers, 'list').mockResolvedValue({ data: [] } as never)
        vi.spyOn(signals, 'previewSubmit').mockImplementation(
            async () =>
                ({
                    valid: true,
                    errors: [],
                    plan: {
                        strategyName: 'Mine',
                        subscriptionModes: this.modes,
                        subscriptions: [{ autoSubmit: true }],
                    },
                }) as never,
        )
        vi.spyOn(signals, 'submit').mockImplementation(
            async ({ body, idempotencyKey }) => {
                this.sent.push({
                    payload: body.payload,
                    key: idempotencyKey,
                })

                return (await this.answer()) as never
            },
        )
    }

    live = {
        charting: new Set<string>(),
        bars: (
            _feed: unknown,
            _asked: unknown,
            onBar: (bar: StreamBar) => void,
            onLink: (link: Link) => void,
        ) => {
            this.onBar = onBar
            this.onLink = onLink

            return () => {
                this.onBar = () => {}
            }
        },
    } as unknown as LiveSource

    say(bar: Candle, closed = false): void {
        this.onBar({
            ...bar,
            time: new Date(bar.time),
            volume: null,
            closed,
        } as never)
    }

    /** A closed bar, which the history has from then on. */
    close(bar: Candle): void {
        this.past.push(bar)
        this.say(bar, true)
    }

    asked = () =>
        this.sent.map(({ payload }) => {
            const { action, quantity, quantityType, sentiment } = payload

            return [action, sentiment, quantity, quantityType].filter(Boolean)
        })
}

/** In when a bar closes above 100, out below 100, with a stop and a target. */
const strategy = defineStrategy({
    name: 'Above',
    start({ orders }) {
        return ({ close }) => {
            if (close > 100) {
                orders.enter('long', {
                    id: 'in',
                    size: { quantity: 10 },
                    stopLoss: { points: 5 },
                    takeProfit: { points: 5 },
                })
            } else if (close < 100) {
                orders.close({ id: 'out' })
            }
        }
    },
})
const plan: ForwardPlan = {
    strategy,
    ticker: AAPL,
    account: null,
    timeframe: '1m',
    session: 'regular',
    inputs: {},
    settings: {},
    sendTo: 'strategy-1',
}

let desk: Desk
let open: Forward[] = []
beforeEach(() => {
    vi.useFakeTimers({ now: START + 1_000 })
    desk = new Desk()
    open = []
})
afterEach(async () => {
    await Promise.all(open.map(one => one.stop()))
    vi.useRealTimers()
})
const settle = () => vi.advanceTimersByTimeAsync(0)
const at = (minute: number, second = 1) =>
    vi.setSystemTime(START + minute * MINUTE + second * 1_000)

async function started(
    change: Partial<ForwardPlan> = {},
    journal: Journal = new MemoryJournal(),
): Promise<Forward> {
    const forward = new Forward(
        desk.client,
        desk.live,
        { ...plan, ...change },
        { journal },
    )
    open.push(forward)
    await settle()
    desk.onLink('live')
    await settle()

    return forward
}

describe('a run', () => {
    test('sends a signal when the simulation fills, while the bar is still open', async () => {
        const forward = await started()
        expect(forward.state).toBe('running')
        expect(forward.subscriptions).toBe(1)
        desk.close(candle(0, [100, 101, 100, 101]))
        await settle()
        expect(desk.sent).toEqual([])
        at(1)
        desk.say(flat(1, 101))
        await settle()
        expect(desk.asked()).toEqual([['buy', 'bullish', '10']])
        expect(desk.sent[0]?.payload).toMatchObject({
            ticker: 'AAPL',
            price: '101',
            time: '2026-03-03T15:01:01.000Z',
            extras: { strategy: 'Above', order: 'in' },
        })
        expect(forward.position).toMatchObject({ side: 'long', quantity: 10 })
        expect(forward.isIn).toBe(true)
        desk.say(candle(1, [101, 106.5, 101, 106.5]))
        await settle()
        expect(desk.asked()[1]).toEqual(['exit'])
        expect(forward.isIn).toBe(false)
        expect(forward.result?.trades).toMatchObject([{ net: 50 }])
        expect(forward.signals).toMatchObject([
            { number: 1, state: 'sent', signalId: 'signal-1' },
            { number: 2, state: 'sent', signalId: 'signal-2' },
        ])
        expect(new Set(desk.sent.map(({ key }) => key)).size).toBe(2)
    })

    test('closes a bar when the next one is here, also when nobody said so', async () => {
        const forward = await started()
        desk.say(candle(0, [100, 102, 100, 102]))
        desk.say(flat(1, 102))
        await settle()
        expect(desk.asked()).toEqual([['buy', 'bullish', '10']])
        // A corrected one changes nothing anymore.
        desk.say(candle(0, [100, 102, 90, 90]), true)
        await settle()
        expect(forward.position?.side).toBe('long')
    })

    test('without a strategy to send to it only simulates', async () => {
        const forward = await started({ sendTo: null })
        desk.close(candle(0, [100, 101, 100, 101]))
        desk.say(flat(1, 101))
        await settle()
        expect(forward.position?.side).toBe('long')
        expect(forward.signals).toEqual([])
        expect(desk.sent).toEqual([])
        expect(desk.client.signals.previewSubmit).not.toHaveBeenCalled()
    })

    test('gives the same as a test of the same bars', async () => {
        const forward = await started({ sendTo: null })
        const bars = [101, 103, 99, 98, 102, 104, 105, 95, 101, 97].map(
            (close, index, all) => {
                const from = all[index - 1] ?? 100

                return candle(index, [
                    from,
                    Math.max(from, close) + 0.5,
                    Math.min(from, close) - 0.5,
                    close,
                ])
            },
        )
        for (const bar of bars) {
            desk.close(bar)
        }
        await settle()
        const past = backtest(strategy, desk.past, {
            instrument: forward.result?.instrument ?? { symbol: '' },
            from: START,
        })
        expect(forward.result?.trades).toEqual(past.trades)
        expect(past.trades.length).toBe(2)
    })
})

describe('how fast a signal leaves', () => {
    const enter = async () => {
        desk.close(candle(0, [100, 101, 100, 101]))
        await settle()
        at(1)
        desk.say(flat(1, 101))
    }

    test('it is remembered before it is sent, and a bar without a signal holds nothing up', async () => {
        const journal = new MemoryJournal()
        const { promise, resolve } = Promise.withResolvers<void>()
        const waits: string[] = []
        const soon: string[] = []
        const slow: Journal = {
            read: () => journal.read(),
            add: async entry => {
                waits.push(entry.type)
                if (entry.type === 'step') {
                    await promise
                }
            },
            addSoon: async entry => {
                soon.push(entry.type)
            },
        }
        const forward = await started({}, slow)
        await enter()
        await settle()
        expect(soon).toEqual(['step'])
        expect(waits).toEqual(['start', 'step'])
        expect(desk.sent).toEqual([])
        expect(forward.signals).toEqual([])
        resolve()
        await settle()
        expect(desk.sent).toHaveLength(1)
    })

    test('two that fill at the same price are two signals', async () => {
        const twice = defineStrategy({
            name: 'Twice',
            settings: { entries: 2 },
            start({ orders }) {
                return ({ close }) => {
                    if (close > 100) {
                        for (const id of ['one', 'two']) {
                            orders.enter('long', { id, size: { quantity: 1 } })
                        }
                    }
                }
            },
        })
        const forward = await started({ strategy: twice })
        await enter()
        await settle()
        expect(desk.asked().map(([action]) => action)).toEqual(['buy', 'add'])
        expect(new Set(desk.sent.map(({ key }) => key)).size).toBe(2)
        expect(
            forward.signals.map(({ number, state }) => [number, state]),
        ).toEqual([
            [1, 'sent'],
            [2, 'sent'],
        ])
    })

    test('it says at once when a bar could not be written down', async () => {
        const full: Journal = {
            read: async () => [],
            add: async () => {},
            addSoon: async () => {
                throw new Error('No room.')
            },
        }
        const forward = await started({}, full)
        desk.close(flat(0))
        await settle()
        expect(forward.state).toBe('failed')
        expect(forward.error).toEqual(new Error('No room.'))
    })

    test('a signal that leaves while it stops does not keep the way open', async () => {
        const clock = vi
            .spyOn(desk.client.market, 'getClock')
            .mockResolvedValue({} as never)
        const { promise, resolve } = Promise.withResolvers<void>()
        const slow: Journal = {
            read: async () => [],
            add: entry => (entry.type === 'step' ? promise : Promise.resolve()),
            addSoon: async () => {},
        }
        const forward = await started({}, slow)
        await enter()
        await settle()
        const stopped = forward.stop()
        resolve()
        await stopped
        expect(desk.sent).toHaveLength(1)
        await vi.advanceTimersByTimeAsync(60_000)
        expect(clock).not.toHaveBeenCalled()
    })

    test('a refusal that comes while the next one is written down does not take that back', async () => {
        const turning = defineStrategy({
            name: 'Turning',
            start({ orders }) {
                return ({ close }) => {
                    if (close > 100) {
                        orders.enter('long', { size: { quantity: 1 } })
                        orders.enter('short', {
                            size: { quantity: 1 },
                            stop: 99,
                            stopLoss: { points: 3 },
                        })
                    }
                }
            },
        })
        const { promise, resolve } = Promise.withResolvers<void>()
        const refused = Promise.withResolvers<{ signalId: string }>()
        let steps = 0
        const slow: Journal = {
            read: async () => [],
            add: async entry => {
                steps += entry.type === 'step' ? 1 : 0
                if (entry.type === 'step' && steps === 2) {
                    await promise
                }
            },
            addSoon: async () => {},
        }
        desk.answer = () => refused.promise
        await started({ strategy: turning }, slow)
        await enter()
        await settle()
        desk.say(candle(1, [101, 101, 99, 99]))
        await settle()
        desk.answer = async () => ({ signalId: 'next' })
        refused.reject(new ValidationError('No.', { status: 422 } as never))
        await settle()
        resolve()
        await settle()
        desk.say(candle(1, [101, 103, 99, 103]))
        await settle()
        expect(desk.asked().map(([action]) => action)).toEqual([
            'buy',
            'sell',
            'exit',
        ])
    })

    test('who listens is told after it left', async () => {
        const forward = await started()
        const sent: number[] = []
        forward.onChange(() => {
            if (forward.signals.length > 0) {
                sent.push(desk.sent.length)
            }
        })
        await enter()
        await settle()
        expect(sent[0]).toBe(1)
        expect(forward.signals[0]?.state).toBe('sent')
    })

    test('the next signal does not wait until an answer is written down', async () => {
        const { promise, resolve } = Promise.withResolvers<void>()
        const slow: Journal = {
            read: async () => [],
            add: entry =>
                entry.type === 'answer' ? promise : Promise.resolve(),
        }
        await started({}, slow)
        await enter()
        desk.say(candle(1, [101, 106, 101, 106]))
        await settle()
        expect(desk.asked().map(([action]) => action)).toEqual(['buy', 'exit'])
        resolve()
    })

    test('the way to TradersPost is opened before a bar ends, and stays open while there is a position', async () => {
        const clock = vi
            .spyOn(desk.client.market, 'getClock')
            .mockRejectedValue(new Error('Busy'))
        const forward = await started()
        desk.say(flat(0))
        await vi.advanceTimersByTimeAsync(56_900)
        expect(clock).not.toHaveBeenCalled()
        await vi.advanceTimersByTimeAsync(1_100)
        expect(clock).toHaveBeenCalledOnce()
        desk.close(candle(0, [100, 101, 100, 101]))
        desk.say(flat(1, 101))
        await settle()
        expect(forward.isIn).toBe(true)
        await vi.advanceTimersByTimeAsync(9_500)
        expect(clock).toHaveBeenCalledTimes(4)
        // Without prices the market is closed.
        await vi.advanceTimersByTimeAsync(300_000)
        expect(clock.mock.calls.length).toBeLessThan(16)
        const count = clock.mock.calls.length
        await forward.stop()
        await vi.advanceTimersByTimeAsync(60_000)
        expect(clock).toHaveBeenCalledTimes(count)
    })

    test('without a strategy to send to nobody is asked', async () => {
        const clock = vi.spyOn(desk.client.market, 'getClock')
        await started({ sendTo: null })
        desk.say(flat(0))
        await vi.advanceTimersByTimeAsync(60_000)
        expect(clock).not.toHaveBeenCalled()
    })
})

describe('what goes wrong', () => {
    const enter = async () => {
        desk.close(candle(0, [100, 101, 100, 101]))
        at(1)
        desk.say(flat(1, 101))
        await settle()
    }

    test('a signal without an answer is not sent again', async () => {
        const forward = await started()
        desk.answer = async () => {
            throw new APIConnectionError('Gone', { outcomeUnknown: true })
        }
        await enter()
        expect(forward.signals).toMatchObject([{ state: 'unclear' }])
        expect(desk.sent).toHaveLength(1)
        // It may have arrived, so the exit goes out.
        desk.answer = async () => ({ signalId: 'x' })
        desk.say(candle(1, [101, 106, 101, 106]))
        await settle()
        expect(desk.asked().at(-1)).toEqual(['exit'])
    })

    test('an exit that never left is sent until it arrives', async () => {
        const forward = await started()
        await enter()
        const { answer } = desk
        desk.answer = async () => {
            throw new APIConnectionError('No network', { retryable: true })
        }
        desk.say(candle(1, [101, 106, 101, 106]))
        await vi.advanceTimersByTimeAsync(60_000)
        expect(forward.signals.at(-1)?.state).toBe('sending')
        desk.answer = answer
        await vi.advanceTimersByTimeAsync(3_000)
        expect(forward.signals.at(-1)?.state).toBe('sent')
        const keys = desk.sent.map(({ key }) => key)
        expect(keys.length).toBeGreaterThan(10)
        expect(new Set(keys).size).toBe(2)
    })

    test('an entry that never left is given up when it is late', async () => {
        const forward = await started()
        desk.answer = async () => {
            throw new APIConnectionError('No network', { retryable: true })
        }
        await enter()
        await vi.advanceTimersByTimeAsync(60_000)
        expect(forward.signals).toMatchObject([{ state: 'refused' }])
        expect(desk.sent.length).toBeLessThan(12)
        expect(forward.isIn).toBe(false)
    })

    test('after one that was refused there is nothing to get out of', async () => {
        const forward = await started()
        desk.answer = async () => {
            throw new ValidationError('No', { status: 422 } as never)
        }
        await enter()
        expect(forward.signals).toMatchObject([
            { state: 'refused', problem: 'No' },
        ])
        expect(forward.isIn).toBe(false)
        desk.say(candle(1, [101, 106, 101, 106]))
        await settle()
        expect(desk.sent).toHaveLength(1)
        expect(forward.signals.at(-1)).toMatchObject({ state: 'missed' })
    })

    test('an entry that comes late is missed, and an exit that comes late is not', async () => {
        const forward = await started()
        await enter()
        desk.onLink('lost')
        desk.past.push(
            candle(1, [101, 101, 95, 96]),
            candle(2, [96, 102, 96, 102]),
            flat(3, 102),
        )
        at(6)
        desk.onLink('live')
        await settle()
        expect(desk.asked()).toEqual([['buy', 'bullish', '10'], ['exit']])
        expect(forward.signals.map(({ state }) => state)).toEqual([
            'sent',
            'sent',
            'missed',
        ])
        // The simulation is in again, and TradersPost is not.
        expect(forward.position?.side).toBe('long')
        expect(forward.isIn).toBe(false)
    })

    test('a short break makes nothing late', async () => {
        await started()
        desk.onLink('lost')
        at(1, 5)
        desk.past.push(candle(0, [100, 101, 100, 101]), flat(1, 101))
        desk.onLink('live')
        await settle()
        expect(desk.asked()).toEqual([['buy', 'bullish', '10']])
    })

    test('the history is read again when that fails', async () => {
        const forward = await started()
        desk.onLink('lost')
        vi.spyOn(desk.client.bars, 'listMarketData').mockRejectedValueOnce(
            new APIConnectionError('Gone'),
        )
        desk.onLink('live')
        await settle()
        expect(forward.state).toBe('running')
        expect(forward.error).toBeInstanceOf(APIConnectionError)
        await vi.advanceTimersByTimeAsync(15_000)
        expect(forward.error).toBeNull()
    })

    test('a strategy with real money has to be allowed', async () => {
        desk.modes = ['paper', 'live']
        expect((await started()).error).toBeInstanceOf(LiveMoneyError)
        expect((await started({ allowLive: true })).state).toBe('running')
    })

    test('a symbol TradersPost does not take', async () => {
        vi.mocked(desk.client.signals.previewSubmit).mockResolvedValue({
            valid: false,
            errors: [{ description: 'Not this one.' }],
            plan: null,
        } as never)
        const { state, error } = await started()
        expect(state).toBe('failed')
        expect(error).toEqual(new TargetError('Not this one.'))
    })
})

describe('after the program was stopped', () => {
    test('it goes on in the middle of a bar, and sends nothing twice', async () => {
        const journal = new MemoryJournal()
        const one = await started({}, journal)
        desk.close(candle(0, [100, 101, 100, 101]))
        at(1)
        desk.say(candle(1, [101, 103, 99, 102]))
        await settle()
        await one.stop()
        const before = one.result
        const two = await started({}, journal)
        expect(two.isIn).toBe(true)
        expect(two.result?.fills).toEqual(before?.fills)
        expect(two.signals).toEqual(one.signals)
        desk.say(candle(1, [101, 106, 99, 106]))
        await settle()
        expect(desk.asked()).toEqual([['buy', 'bullish', '10'], ['exit']])
        expect(desk.sent.map(({ key }) => key?.slice(-2))).toEqual(['-1', '-2'])
    })

    test('a signal that was on its way is unclear', async () => {
        const journal = new MemoryJournal()
        await started({}, journal)
        desk.answer = () => new Promise(() => {})
        desk.close(candle(0, [100, 101, 100, 101]))
        desk.say(flat(1, 101))
        await settle()
        open = []
        const two = await started({}, journal)
        expect(two.signals).toMatchObject([{ state: 'unclear' }])
        expect(two.isIn).toBe(true)
        expect(desk.sent).toHaveLength(1)
    })

    test('a journal is for one plan', async () => {
        const journal = new MemoryJournal()
        await started({}, journal)
        const { error } = await started({ timeframe: '5m' }, journal)
        expect(error).toBeInstanceOf(OtherRunError)
    })

    test('it can get out when it stops', async () => {
        const forward = await started()
        desk.close(candle(0, [100, 101, 100, 101]))
        at(1)
        desk.say(flat(1, 101))
        await settle()
        await forward.stop({ isGettingOut: true })
        expect(desk.asked().at(-1)).toEqual(['exit'])
        expect(forward.state).toBe('stopped')
    })
})

describe('a journal in a file', () => {
    let folder: string
    beforeEach(() => {
        folder = mkdtempSync(join(tmpdir(), 'journal-'))
    })
    afterEach(() => rmSync(folder, { recursive: true }))
    const answer = (number: number) => ({
        type: 'answer' as const,
        number,
        state: 'sent' as const,
        signalId: 'ä',
        problem: null,
    })

    test('keeps what was written whole', async () => {
        const path = join(folder, 'run.jsonl')
        const one = new FileJournal(path)
        expect(await one.read()).toEqual([])
        await one.add(answer(1))
        writeFileSync(path, `${readFileSync(path, 'utf8')}{"type":"ans`)
        await one.close()
        const two = new FileJournal(path)
        expect(await two.read()).toEqual([answer(1)])
        await two.add(answer(2))
        expect(await two.read()).toEqual([answer(1), answer(2)])
    })

    test('keeps the order, whether something waits for an entry or not', async () => {
        const path = join(folder, 'run.jsonl')
        const one = new FileJournal(path)
        await one.read()
        one.addSoon(answer(1))
        one.addSoon(answer(2))
        const added = one.add(answer(3))
        const last = one.addSoon(answer(4))
        await added
        const lines = () => readFileSync(path, 'utf8').split('\n').length - 1
        expect(lines()).toBeGreaterThanOrEqual(3)
        await vi.advanceTimersByTimeAsync(20)
        await last
        expect(lines()).toBe(4)
        await one.close()
        const two = new FileJournal(path)
        expect(await two.read()).toEqual([1, 2, 3, 4].map(answer))
        await two.close()
    })

    test('after something could not be written, nothing is', async () => {
        const path = join(folder, 'none', 'run.jsonl')
        const one = new FileJournal(path)
        const soon = one.addSoon(answer(1))
        await expect(one.add(answer(2))).rejects.toThrow()
        await expect(soon).rejects.toThrow()
        mkdirSync(join(folder, 'none'))
        await expect(one.add(answer(3))).rejects.toThrow()
        await expect(one.close()).rejects.toThrow()
        expect(existsSync(path)).toBe(false)
    })

    test('is for one program', async () => {
        const path = join(folder, 'run.jsonl')
        writeFileSync(`${path}.lock`, String(process.ppid))
        await expect(new FileJournal(path).read()).rejects.toThrow(InUseError)
        // One that is gone.
        writeFileSync(`${path}.lock`, '99999999')
        expect(await new FileJournal(path).read()).toEqual([])
    })
})

describe('what is asked for', () => {
    const asked = (
        before: number,
        after: number,
        told: 'long' | 'short' | null,
        isLate = false,
        assetClass: Instrument['assetClass'] = 'us_equity',
    ) => askedFor({ before, after, told, isLate, assetClass })

    test('each way a position can change', () => {
        expect(asked(0, -5, null)).toEqual({
            action: 'sell',
            sentiment: 'bearish',
            quantity: '5',
        })
        expect(asked(10, -5, 'long')).toMatchObject({
            action: 'sell',
            quantity: '5',
        })
        expect(asked(10, 15, 'long')).toEqual({ action: 'add', quantity: '5' })
        expect(asked(-30, -20, 'short')).toEqual({
            action: 'exit',
            quantity: '33.3333',
            quantityType: 'percent_of_position',
        })
        expect(asked(3, 1, 'long', false, 'futures')).toEqual({
            action: 'exit',
            quantity: '2',
        })
        expect(asked(3, 0, 'long')).toEqual({ action: 'exit' })
    })

    test('late: only what gets out', () => {
        expect(asked(0, 5, null, true)).toBeNull()
        expect(asked(10, 15, 'long', true)).toBeNull()
        expect(asked(10, -5, 'long', true)).toEqual({ action: 'exit' })
        expect(asked(10, 5, 'long', true)).toMatchObject({ action: 'exit' })
    })

    test('nothing for a position that was never opened', () => {
        expect(asked(10, 5, null)).toBeNull()
        expect(asked(10, 0, null)).toBeNull()
        expect(asked(10, 15, null)).toBeNull()
    })
})

test('the way of the price', () => {
    const bar = candle(0, [10, 14, 9, 12])
    expect(wayTo(bar, null)).toEqual([10, 9, 14, 12])
    expect(wayTo(bar, { high: 14, low: 10, close: 11 })).toEqual([9, 12])
    expect(shortened([10, 11, 14, 12, 13, 9, 11, 10])).toEqual([10, 14, 9, 10])
    expect(shortened([10])).toEqual([10])
})
