// Turning accounts on and off, locking, adding and deleting them, and what the stream tells of it.
import { createClient } from '@traderspost/sdk'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { type Mock, startMock } from '../src/server.ts'
import { call } from './call.ts'

let mock: Mock
let id: string

beforeEach(async () => {
    mock = await startMock()
    id = mock.at('traderspost').id
})
afterEach(() => mock.close())

const ask = (what: string, body?: unknown) => call(mock, what, body)
const order = {
    symbol: 'ETH-USD',
    side: 'buy',
    order_type: 'market',
    quantity: '1',
}

test('an account that is turned off is not read or traded', async () => {
    const off = await ask(`POST connection-accounts/${id}/disable`)
    expect(off.body.result).toEqual({
        id,
        mode: 'paper',
        enabled: false,
        changed: true,
    })
    for (const what of ['GET', 'POST']) {
        const body = what === 'POST' ? order : undefined
        const answer = await ask(
            `${what} connection-accounts/${id}/orders`,
            body,
        )
        expect(answer).toMatchObject({
            status: 409,
            body: { code: 'connection_account_disabled' },
        })
    }
})

test('a locked account closes a position and opens none', async () => {
    const orders = `POST connection-accounts/${id}/orders`
    await ask(orders, order)
    const { body } = await ask(`POST connection-accounts/${id}/lock`, {
        duration: '60',
    })
    expect(body.result.succeeded).toMatchObject([{ id, scope: 'account' }])

    expect((await ask(orders, order)).body.code).toBe('entry_locked')
    const preview = await ask(`${orders}?dry_run=true`, order)
    expect(preview.body.preview.blocked_by).toHaveLength(1)
    const closing = { ...order, side: 'sell' }
    expect((await ask(orders, closing)).status).toBe(201)
    expect((await ask(`DELETE connection-accounts/${id}`)).status).toBe(409)
})

test('a change of several says what it did with each', async () => {
    const nobody = '00000000-0000-4000-8000-999999999999'
    const ids = [id, nobody]
    const turnOn = await ask('POST connections/enable', { ids })
    expect(turnOn.body.result).toEqual({
        succeeded: [],
        unchanged: [id],
        not_found: [nobody],
    })
    const lost = await ask('POST connections/enable', { ids: [nobody] })
    expect(lost.status).toBe(404)
})

test('another paper account can be added, and a broker sends to its sign-in', async () => {
    const { body } = await ask('GET brokers')
    const idOf = (slug: string) =>
        body.data.find((one: { slug: string }) => one.slug === slug).id
    const made = await ask('POST connections', {
        broker_id: idOf('traderspost'),
    })
    expect(made.status).toBe(201)
    expect(mock.accounts).toHaveLength(6)
    const other = await ask('POST connections', { broker_id: idOf('alpaca') })
    expect(other).toMatchObject({
        status: 202,
        body: {
            result: { status: 'authorization_required', connection: null },
        },
    })
})

test('a paper account starts over', async () => {
    await ask(`POST connection-accounts/${id}/orders`, order)
    await ask(`POST connection-accounts/${id}/reset`, {
        reset_amount: '5000',
        reset_positions: true,
        reset_orders: true,
    })
    const { broker } = mock.at('traderspost')
    expect(broker.account().equity).toBe('5000.00')
    expect([broker.orders(), broker.positions()]).toEqual([[], []])
    const live = mock.at('coinbase').id
    const answer = await ask(`POST connection-accounts/${live}/reset`, {
        reset_amount: '5000',
    })
    expect(answer.body.code).toBe('not_traderspost_paper')
})

test('the stream tells that an account is gone', async () => {
    const client = createClient({ baseUrl: mock.url, token: mock.token })
    const stream = client.stream({ subscriptions: [{ channels: ['orders'] }] })
    const told = new Promise<unknown>(resolve =>
        stream.on('*', event => {
            if (event.type === 'subscribed') {
                void ask(`DELETE connection-accounts/${id}`)
            } else if (event.type === 'access.changed') {
                resolve(event.data)
            }
        }),
    )
    const running = stream.start()

    expect(await told).toMatchObject({
        access: { added: [], removed: [{ connectionAccountId: id }] },
    })
    stream.close()
    await running
})
