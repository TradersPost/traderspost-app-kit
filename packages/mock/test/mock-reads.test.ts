// What an app can read besides orders and positions, and what the mock says to a call it does not have.
import { createClient, type TradersPostClient } from '@traderspost/sdk'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { type Mock, startMock } from '../src/server.ts'

let mock: Mock
let client: TradersPostClient
let id: string

beforeEach(async () => {
    mock = await startMock()
    client = createClient({ baseUrl: mock.url, token: mock.token })
    id = mock.at('traderspost').id
})
afterEach(() => mock.close())

const NOBODY = '00000000-0000-4000-8000-999999999999'
const post = (path: string, body: object = {}) =>
    fetch(`${mock.url}/v1/${path}`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${mock.token}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
    })

test('takes a signal once, and lists it', async () => {
    const [strategy] = (await client.strategies.list()).data
    const signal = {
        body: {
            strategyId: strategy?.id ?? '',
            payload: { ticker: 'AAPL', action: 'exit' as const },
        },
        idempotencyKey: 'one',
    }
    const before = (await client.signals.list()).data.length
    const { valid, plan } = await client.signals.previewSubmit({
        body: signal.body,
    })
    expect(valid).toBe(true)
    expect(plan?.subscriptionModes).toEqual(['paper'])
    const { signalId } = await client.signals.submit(signal)
    expect((await client.signals.submit(signal)).signalId).toBe(signalId)
    const { data } = await client.signals.list()
    expect(data).toHaveLength(before + 1)
    expect(data[0]).toMatchObject({ id: signalId, action: 'exit' })
    const wrong = await client.signals.previewSubmit({
        body: { ...signal.body, payload: { ticker: 'NOPE', action: 'buy' } },
    })
    expect(wrong).toMatchObject({ valid: false, plan: null })
})

test('answers what is made with a 201, and a preview with a 200', async () => {
    const order = {
        symbol: 'BTC-USD',
        asset_class: 'crypto',
        side: 'buy',
        order_type: 'market',
        quantity: '1',
    }
    const orders = `connection-accounts/${id}/orders`

    expect((await post('streaming/sessions')).status).toBe(201)
    expect((await post(orders, order)).status).toBe(201)
    expect((await post(`${orders}?dry_run=true`, order)).status).toBe(200)
})

test('reads one of each, not the list', async () => {
    const { order } = await client.orders.create({
        id,
        body: {
            symbol: 'BTC-USD',
            assetClass: 'crypto',
            side: 'buy',
            orderType: 'market',
            quantity: '1',
        },
    })
    const orderId = order.id ?? ''
    const [ticker] = (await client.tickers.list({ query: 'AAPL' })).data
    const [broker] = (await client.brokers.list()).data

    expect((await client.orders.get({ id, orderId })).id).toBe(orderId)
    expect(
        (await client.positions.get({ id, symbol: 'BTC-USD' })).quantity,
    ).toBe('1')
    expect((await client.connectionAccounts.get({ id })).id).toBe(id)
    expect((await client.connections.get({ id })).accounts[0]?.id).toBe(id)
    expect(await client.tickers.get({ id: ticker?.id ?? '' })).toEqual(ticker)
    expect(await client.brokers.get({ id: broker?.id ?? '' })).toEqual(broker)
})

test('has a strategy whose signal became a trade', async () => {
    const [strategy] = (await client.strategies.list()).data
    const strategyId = strategy?.id ?? ''
    const [subscription] = (await client.subscriptions.list({ strategyId }))
        .data
    const [signal] = (await client.signals.list()).data
    const [trade] = (await client.trades.list({ signalId: signal?.id })).data

    expect(trade).toMatchObject({
        subscriptionId: subscription?.id,
        connectionAccountId: id,
        symbol: 'AAPL',
    })
    expect(await client.strategies.get({ id: strategyId })).toEqual(strategy)
    expect(
        await client.subscriptions.get({ id: subscription?.id ?? '' }),
    ).toEqual(subscription)
    expect(await client.signals.get({ id: signal?.id ?? '' })).toEqual(signal)
    expect(await client.trades.get({ id: trade?.id ?? '' })).toEqual(trade)
    expect(
        (await client.strategies.getWebhook({ id: strategyId })).url,
    ).toMatch(mock.url)
    expect(
        (await client.strategies.listAccess({ id: strategyId })).data,
    ).toEqual([])
})

test('knows the customer, and that a connection works', async () => {
    expect((await client.account.get()).isActive).toBe(true)
    expect(
        (await client.connectionAccounts.verify({ id })).probe.reachable,
    ).toBe(true)
})

test('keeps to a filter', async () => {
    const { data } = await client.connectionAccounts.list({ mode: 'live' })

    expect(data.map(({ mode }) => mode)).toEqual(['live', 'live'])
    expect(
        (await client.connections.list({ broker: 'ts' })).data.map(
            ({ brokerSlug }) => brokerSlug,
        ),
    ).toEqual(['ts'])
    expect((await client.connections.list({ enabled: false })).data).toEqual([])
    expect((await client.trades.list({ symbol: 'MSFT' })).data).toEqual([])
    expect((await client.strategies.list({ enabled: false })).data).toEqual([])
})

test('says that something is not there', async () => {
    await expect(client.trades.get({ id: NOBODY })).rejects.toMatchObject({
        status: 404,
    })
    await expect(
        client.orders.get({ id, orderId: 'none' }),
    ).rejects.toMatchObject({ status: 404 })
    await expect(
        client.positions.get({ id, symbol: 'MSFT' }),
    ).rejects.toMatchObject({ code: 'position_not_found' })
})

test('sends no order for a call it does not have', async () => {
    const response = await post(`connection-accounts/${id}/orders/x/copy`, {
        symbol: 'BTC-USD',
        side: 'buy',
        order_type: 'market',
        quantity: '1',
    })

    expect(response.status).toBe(501)
    expect(await response.json()).toMatchObject({ code: 'not_in_mock' })
    expect(mock.at('traderspost').broker.orders()).toEqual([])
})
