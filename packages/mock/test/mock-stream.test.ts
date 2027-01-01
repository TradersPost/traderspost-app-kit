// The streams as they are on the wire: what they answer to a command, and how they break.
import { once } from 'node:events'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { WebSocket } from 'ws'
import { type Mock, startMock } from '../src/server.ts'
import { call } from './call.ts'

type Message = Record<string, unknown>

let mock: Mock

beforeEach(async () => {
    // The seconds of the mock go by when a test says so.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    mock = await startMock()
})
afterEach(async () => {
    await mock.close()
    vi.useRealTimers()
})

/** Opens an endpoint. `next` waits for a message of a type. */
async function open(endpoint: string) {
    const { body } = await call(mock, 'POST streaming/sessions')
    const { url, ticket } = body.endpoints[endpoint]
    const socket = new WebSocket(url, ['traderspost.v1', `ticket.${ticket}`])
    const messages: Message[] = []
    let look = () => {}
    socket.on('message', data => {
        messages.push(JSON.parse(String(data)))
        look()
    })
    const next = (type: string, field = 'type') =>
        new Promise<Message>(resolve => {
            look = () => {
                const at = messages.findIndex(one => one[field] === type)
                const found = messages[at]
                if (found !== undefined) {
                    messages.splice(0, at + 1)
                    look = () => {}
                    resolve(found)
                }
            }
            look()
        })
    const say = (command: unknown) => socket.send(JSON.stringify(command))
    await next('hello')

    return { socket, next, say, url, ticket }
}

test.each([
    [{ op: 'dance' }, 'unknown_op'],
    [{ op: 'subscribe', channels: ['quotes'] }, 'wrong_endpoint'],
    [{ op: 'subscribe', channels: ['gossip'] }, 'validation_failed'],
    [{ op: 'subscribe', channels: ['orders'], accounts: ['x'] }, 'not_found'],
    [{ op: 'unsubscribe', subscription_id: 'sub_9' }, 'not_found'],
    [{ op: 'reauthorize', ticket: 'x' }, 'invalid_ticket'],
])('%j is answered with %s', async (command, code) => {
    const { say, next, socket } = await open('trading')
    say({ id: 'one', ...command })

    expect(await next('error')).toMatchObject({ id: 'one', code })
    socket.close()
})

test('prices come for what there is, and for what is added', async () => {
    const { say, next, socket } = await open('market')
    say({
        op: 'subscribe',
        id: '1',
        channels: ['quotes'],
        sources: ['traderspost'],
        symbols: ['AAPL', 'NOPE'],
    })
    expect(await next('subscribed')).toMatchObject({
        rejected_symbols: [{ symbol: 'NOPE', code: 'invalid_symbol' }],
    })
    expect(await next('quote')).toMatchObject({
        context: { source: 'traderspost' },
        data: { quote: { symbol: 'AAPL' } },
    })
    say({
        op: 'modify',
        id: '2',
        subscription_id: 'sub_1',
        add_symbols: ['BTC-USD'],
        remove_symbols: ['AAPL'],
    })
    await next('modified')
    vi.advanceTimersByTime(1_000)
    expect(await next('quote')).toMatchObject({
        data: { quote: { symbol: 'BTC-USD' } },
    })
    socket.close()
})

test('a ticket opens one connection', async () => {
    const { url, ticket, socket } = await open('trading')
    const again = new WebSocket(url, ['traderspost.v1', `ticket.${ticket}`])

    expect((await once(again, 'close'))[0]).toBe(4408)
    socket.close()
})

test('a signal is told with what came of it', async () => {
    const { say, next, socket } = await open('events')
    say({ op: 'subscribe', id: '1', channels: ['signals', 'trades'] })
    await next('subscribed')
    const [{ id }] = (await call(mock, 'GET strategies')).body.data
    const payload = { ticker: 'AAPL', action: 'buy' }
    await call(mock, 'POST signals', { strategy_id: id, payload })

    expect(await next('signal')).toMatchObject({ event: 'created' })
    expect(await next('trade')).toMatchObject({
        event: 'submitted',
        data: { trade: { strategy_id: id, status: 'submitted' } },
    })
    socket.close()
})

test('an account whose broker is signed out has no stream', async () => {
    mock.play('connection-lost')
    const { say, next, socket } = await open('trading')
    say({
        op: 'subscribe',
        id: '1',
        channels: ['orders'],
        accounts: [mock.at('coinbase').id],
    })
    expect(await next('subscribed')).toMatchObject({
        accounts: [{ state: 'unavailable', reason: 'auth_failed' }],
    })
    expect(await next('status')).toMatchObject({
        data: { status: { state: 'closed', reason: 'auth_failed' } },
    })
    socket.close()
})

test('the streams break in three ways, one after the other', async () => {
    mock.play('stream-drops')
    const first = await open('trading')
    first.say({ op: 'subscribe', id: '1', channels: ['orders'] })
    await first.next('subscribed')
    vi.advanceTimersByTime(10_000)
    await first.next('upstream_reconnected', 'reason')

    const isClosed = once(first.socket, 'close')
    vi.advanceTimersByTime(10_000)
    expect(await first.next('goodbye')).toMatchObject({
        reason: 'going_away',
        reconnect_after_ms: expect.any(Number),
    })
    expect((await isClosed)[0]).toBe(4503)

    const second = await open('trading')
    const isGone = once(second.socket, 'close')
    vi.advanceTimersByTime(10_000)
    expect((await isGone)[0]).toBe(1006)
})
