// @vitest-environment jsdom
import {
    type StreamEvent,
    StreamReplacedError,
    type TradersPostClient,
} from '@traderspost/sdk'
import { beforeEach, expect, test, vi } from 'vitest'
import { LiveStream } from '../src/live.ts'

/** The stream of the SDK, of which a test says the events. */
const sdk = {
    say: (_event: unknown) => {},
    resync: vi.fn(),
    unsubscribe: vi.fn(),
    subscribe: vi.fn(),
    end: (_error: unknown) => {},
}
const client = {
    stream: () => ({
        on: (_type: string, listener: (event: unknown) => void) => {
            sdk.say = listener
        },
        subscribe: (request: unknown) => {
            sdk.subscribe(request)

            return { id: 1, unsubscribe: sdk.unsubscribe }
        },
        resync: sdk.resync,
        start: () =>
            new Promise((_, reject) => {
                sdk.end = reject
            }),
    }),
} as unknown as TradersPostClient

const on = {
    orders: vi.fn(),
    positions: vi.fn(),
    order: vi.fn(),
    position: vi.fn(),
    missed: vi.fn(),
    link: vi.fn(),
}
const say = (event: Record<string, unknown>, account = 'one') =>
    sdk.say({
        endpoint: 'trading',
        context: { connectionAccountId: account },
        ...event,
    } as unknown as StreamEvent)
const snapshot = (parts: Record<string, unknown>) =>
    say({
        type: 'snapshot',
        channel: 'orders',
        seq: 5,
        part: 1,
        parts: 1,
        reason: 'subscribe',
        ...parts,
    })

/** What is asked for together is subscribed to right after. */
const settled = () => Promise.resolve()

let stream: LiveStream

beforeEach(async () => {
    vi.clearAllMocks()
    stream = new LiveStream(client)
    stream.trades('one', on)
    await settled()
})

test('a snapshot in parts is told when it is whole', () => {
    snapshot({ parts: 2, data: { orders: ['a'] } })
    expect(on.orders).not.toHaveBeenCalled()
    snapshot({ part: 2, parts: 2, data: { orders: ['b'] } })

    expect(on.orders).toHaveBeenCalledWith(['a', 'b'])
})

test('a number that was skipped is a change that was missed', () => {
    snapshot({ data: { orders: [] } })
    say({ type: 'order', seq: 6, data: { order: 'six' } })
    expect(on.missed).not.toHaveBeenCalled()
    say({ type: 'order', seq: 8, data: { order: 'eight' } })

    expect(on.order).toHaveBeenCalledTimes(2)
    expect(on.missed).toHaveBeenCalledTimes(1)
    expect(sdk.resync).toHaveBeenCalledTimes(1)
})

test('orders and positions are numbered on their own', () => {
    snapshot({ data: { orders: [] } })
    snapshot({ channel: 'positions', seq: 40, data: { positions: [] } })
    say({ type: 'order', seq: 6, data: { order: {} } })
    say({ type: 'position', seq: 41, data: { position: {} } })

    expect(on.missed).not.toHaveBeenCalled()
})

test('what is of another account is not told', () => {
    say({ type: 'order', seq: 1, data: { order: {} } }, 'two')

    expect(on.order).not.toHaveBeenCalled()
})

test('a connection that is lost and back starts to count anew', () => {
    snapshot({ data: { orders: [] } })
    say({ type: 'stream.reconnecting' })
    expect(on.link).toHaveBeenLastCalledWith('lost')
    say({
        type: 'subscribed',
        accounts: [{ connectionAccountId: 'one', state: 'active' }],
    })
    expect(on.link).toHaveBeenLastCalledWith('live')
    say({ type: 'order', seq: 90, data: { order: {} } })

    expect(on.missed).not.toHaveBeenCalled()
})

test('accounts that are asked for together share one subscription', async () => {
    vi.clearAllMocks()
    const other = { ...on, order: vi.fn() }
    const both = new LiveStream(client)
    const stopOne = both.trades('one', on)
    const stopTwo = both.trades('two', other)
    await settled()

    expect(sdk.subscribe).toHaveBeenCalledTimes(1)
    expect(sdk.subscribe).toHaveBeenCalledWith({
        channels: ['orders', 'positions'],
        accounts: ['one', 'two'],
    })
    say({ type: 'order', seq: 1, data: { order: 'of two' } }, 'two')
    expect(on.order).not.toHaveBeenCalled()
    expect(other.order).toHaveBeenCalledWith('of two')

    stopOne()
    expect(sdk.unsubscribe).not.toHaveBeenCalled()
    stopTwo()
    expect(sdk.unsubscribe).toHaveBeenCalledTimes(1)
})

test('one account that is refused does not take the others with it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const second = { ...on, link: vi.fn() }
    const both = new LiveStream(client)
    both.trades('gone', on)
    both.trades('two', second)
    await settled()
    vi.clearAllMocks()
    say({ type: 'error', code: 'not_found', message: 'No such account.' })
    await settled()

    expect(sdk.subscribe.mock.calls.map(([{ accounts }]) => accounts)).toEqual([
        ['gone'],
        ['two'],
    ])
    say({ type: 'error', code: 'not_found', message: 'No such account.' })
    say({
        type: 'subscribed',
        accounts: [{ connectionAccountId: 'two', state: 'active' }],
    })
    expect(on.link).toHaveBeenLastCalledWith('refused')
    expect(second.link).toHaveBeenLastCalledWith('live')
})

test('a broker that streams no quotes leaves them to TradersPost', async () => {
    const onQuote = vi.fn()
    stream.quotes('one', ['ESH2027'], onQuote)
    await settled()

    expect(sdk.subscribe).toHaveBeenLastCalledWith(
        expect.objectContaining({
            sources: ['traderspost'],
            symbols: ['ESH2027'],
        }),
    )
    const quote = { symbol: 'ESH2027', last: '7469' }
    sdk.say({
        endpoint: 'market',
        type: 'quote',
        context: { source: 'traderspost' },
        data: { quote },
    })
    expect(onQuote).toHaveBeenCalledWith(quote)
})

test('an app takes the stream back that went somewhere else, and not twice', async () => {
    sdk.end(new StreamReplacedError('Another one took over.', 'market'))
    await vi.waitFor(() =>
        expect(on.link).toHaveBeenLastCalledWith('elsewhere'),
    )
    stream.takeBack()
    stream.takeBack()

    expect(sdk.subscribe).toHaveBeenCalledTimes(2)
})

test('new results are told, and those of a time without a connection when it is back', () => {
    const onChange = vi.fn()
    const onLink = vi.fn()
    stream.analytics(onChange, onLink)
    const events = { endpoint: 'events', context: {} }
    say({ ...events, type: 'subscribed' })
    expect(onLink).toHaveBeenLastCalledWith('live')
    expect(onChange).not.toHaveBeenCalled()
    say({ ...events, type: 'app.event', channel: 'analytics' })
    expect(onChange).toHaveBeenCalledTimes(1)

    say({ ...events, type: 'stream.reconnecting' })
    expect(onLink).toHaveBeenLastCalledWith('lost')
    say({ ...events, type: 'subscribed' })
    expect(onChange).toHaveBeenCalledTimes(2)
})

test("tells when the feed of TradersPost's own data is down", async () => {
    const link = vi.fn()
    const other = vi.fn()
    const bars = (symbol: string, onLink: typeof link) =>
        stream.bars(
            { name: 'traderspost', label: '' },
            { symbol, timeframe: '1m', session: 'regular' },
            vi.fn(),
            onLink,
        )
    const market = (event: object) =>
        sdk.say({ endpoint: 'market', context: {}, ...event })
    const status = (state: string) =>
        market({ type: 'status', channel: 'bars', data: { status: { state } } })
    bars('AAPL', link)
    await settled()
    market({ type: 'subscribed', accounts: [] })
    expect(link).toHaveBeenLastCalledWith('live')
    status('reconnecting')
    expect(link).toHaveBeenLastCalledWith('connecting')

    // What is refused now is the other one, though this one waits too.
    bars('NOPE', other)
    await settled()
    market({ type: 'error', code: 'unknown_symbol', message: 'No' })
    expect(other).toHaveBeenLastCalledWith('refused')
    expect(link).toHaveBeenLastCalledWith('connecting')
    status('open')
    expect(link).toHaveBeenLastCalledWith('live')
})
