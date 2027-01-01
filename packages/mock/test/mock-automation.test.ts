// From a signal to an order, and everything around it that a customer can set.
import { afterEach, beforeEach, expect, test } from 'vitest'
import { type Mock, startMock } from '../src/server.ts'
import { call } from './call.ts'

let mock: Mock
let strategy: string

beforeEach(async () => {
    mock = await startMock()
    strategy = (await ask('GET strategies')).body.data[0].id
})
afterEach(() => mock.close())

const ask = (what: string, body?: unknown, headers?: Record<string, string>) =>
    call(mock, what, body, headers)
const send = (payload: object) =>
    ask('POST signals', { strategy_id: strategy, payload })
const newest = async () => (await ask('GET trades?limit=1')).body.data[0]
const held = () => mock.at('traderspost').broker.position('AAPL')

test('a signal becomes a trade, an order and a position, and the next one closes it', async () => {
    expect((await send({ ticker: 'AAPL', action: 'buy' })).status).toBe(201)
    const bought = await newest()
    expect(bought).toMatchObject({
        status: 'submitted',
        entry_order: { side: 'buy', quantity: '10', status: 'filled' },
        exit_order: null,
    })
    expect(held()?.quantity).toBe('10')

    await send({ ticker: 'AAPL', action: 'buy' })
    expect(await newest()).toMatchObject({
        status: 'rejected',
        plan_message_codes: ['position-already-open'],
    })

    await send({ ticker: 'AAPL', action: 'exit' })
    expect(await newest()).toMatchObject({
        status: 'submitted',
        exit_order: { side: 'sell' },
    })
    expect(held()).toBeUndefined()
    const { body } = await ask(
        'GET analytics/trades?status=closed&symbols=AAPL&date_range=today',
    )
    expect(body.data[0]).toMatchObject({
        quantity: '10',
        entry_strategy_id: strategy,
    })
})

test('TradingView sends it to the address of the webhook', async () => {
    const { url } = (await ask(`GET strategies/${strategy}/webhook`)).body
    const path = new URL(url).pathname
    const post = (to: string, payload: object) =>
        fetch(`${mock.url}${to}`, {
            method: 'POST',
            body: JSON.stringify(payload),
        })

    const taken = await post(path, { ticker: 'AAPL', action: 'buy' })
    expect(await taken.json()).toEqual({ success: true })
    expect(held()?.quantity).toBe('10')

    await ask(`POST strategies/${strategy}/rotate-webhook`)
    await post(path, { ticker: 'AAPL', action: 'exit' })
    expect((await ask('GET signals?limit=1')).body.data[0]).toMatchObject({
        status: 'failed',
        message_code: 'invalid_password',
    })
    expect(held()?.quantity).toBe('10')
})

test('a trade waits for a yes when the subscription does not submit by itself', async () => {
    const [{ id }] = (await ask('GET subscriptions')).body.data
    await ask(`PATCH subscriptions/${id}`, { auto_submit: false })
    await send({ ticker: 'AAPL', action: 'buy' })
    const first = await newest()
    expect(first).toMatchObject({ status: 'new', entry_order: null })

    const refused = await ask(`POST trades/${first.id}/reject`)
    expect(refused.body.result.status).toBe('rejected_by_user')
    const again = await ask(`POST trades/${first.id}/approve`)
    expect(again).toMatchObject({
        status: 409,
        body: { code: 'trade_action_not_allowed' },
    })

    const retried = (await ask(`POST trades/${first.id}/retry`)).body.result
    expect(retried.id).not.toBe(first.id)
    await ask(`PATCH trades/${retried.id}`, { quantity: '4' })
    const approved = await ask(`POST trades/${retried.id}/approve`)
    expect(approved.body.result.status).toBe('submitted')
    expect(held()?.quantity).toBe('4')
})

test('the settings of a strategy go to those who follow it, and into the order', async () => {
    const settings = {
        quantity_calculation_method: 'fixed_quantity',
        quantity: '3',
        take_profit_value_type: 'percent',
        take_profit_percent: '5',
        stop_loss_value_type: 'percent',
        stop_loss_percent: '2',
    }
    const preview = (
        await ask(`PATCH strategies/${strategy}?dry_run=true`, settings)
    ).body.preview
    expect(preview.changed).toContain('trade_configuration.quantity.value')
    expect(preview.synced_subscriptions).toHaveLength(1)
    await ask(`PATCH strategies/${strategy}`, settings)
    await send({ ticker: 'AAPL', action: 'buy' })

    expect(held()?.quantity).toBe('3')
    const [order] = mock.at('traderspost').broker.orders()
    expect(order?.legs.map(({ type }) => type)).toEqual(['limit', 'stop'])
})

test('a strategy of its own can be made, traded in an account and deleted', async () => {
    const wrong = await ask('POST strategies', { name: 'X', tickers: ['NOPE'] })
    expect(wrong).toMatchObject({
        status: 422,
        body: { code: 'ticker_not_found' },
    })
    const made = await ask('POST strategies', {
        name: 'X',
        tickers: ['ETH-USD'],
    })
    expect(made.status).toBe(201)
    const { id } = made.body.result
    const at = (broker: string) =>
        ask('POST subscriptions', {
            strategy_id: id,
            connection_account_id: mock.at(broker).id,
        })

    expect((await at('coinbase')).body.code).toBe('strategy_unavailable')
    expect((await at('tradovate')).body.code).toBe('connection_unavailable')
    expect((await at('traderspost')).status).toBe(201)
    expect(
        (await ask(`GET subscriptions?strategy_id=${id}`)).body.data,
    ).toHaveLength(1)

    await ask(`DELETE strategies/${id}`)
    expect((await ask(`GET strategies/${id}`)).status).toBe(404)
    expect(
        (await ask(`GET subscriptions?strategy_id=${id}`)).body.data,
    ).toEqual([])
})
