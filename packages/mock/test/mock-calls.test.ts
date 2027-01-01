// What the mock does with every call before it answers: pages, filters, permissions, keys, and what is wrong with it.
import { afterEach, beforeEach, expect, test } from 'vitest'
import { type Mock, startMock } from '../src/server.ts'
import { call } from './call.ts'

let mock: Mock
let orders: string

beforeEach(async () => {
    mock = await startMock()
    orders = `connection-accounts/${mock.at('traderspost').id}/orders`
})
afterEach(() => mock.close())

const ask = (what: string, body?: unknown, headers?: Record<string, string>) =>
    call(mock, what, body, headers)
const order = {
    symbol: 'ETH-USD',
    side: 'buy',
    order_type: 'market',
    quantity: '1',
}

test('a list comes page by page, without a gap', async () => {
    const all = (await ask('GET tickers?limit=100')).body.data
    const seen: unknown[] = []
    let more = ''
    do {
        const { body } = await ask(`GET tickers?limit=7${more}`)
        seen.push(...body.data)
        more = body.pagination.has_more
            ? `&cursor=${body.pagination.next_cursor}`
            : ''
    } while (more !== '')

    expect(seen).toEqual(all)
})

test.each([
    ['GET strategies?limit=0', 422, 'validation_failed'],
    ['GET strategies?cursor=x', 400, 'invalid_cursor'],
    ['GET strategies?colour=red', 422, 'validation_failed'],
    ['GET trades?status=lost', 422, 'validation_failed'],
    ['GET market/clock', 422, 'validation_failed'],
    ['GET strategies?fields=colour', 422, 'validation_failed'],
    ['GET strategies/nobody', 404, 'not_found'],
    ['DELETE account', 405, 'method_not_allowed'],
    ['GET horoscope', 501, 'not_in_mock'],
])('%s is a %i %s', async (what, status, code) => {
    const answer = await ask(what)

    expect(answer).toMatchObject({ status, body: { status, code } })
    expect(answer.headers.get('content-type')).toBe('application/problem+json')
    expect(answer.body.request_id).toBe(answer.headers.get('x-request-id'))
})

test('a body that is no JSON is a 400', async () => {
    expect((await ask(`POST ${orders}`, '{')).body.code).toBe('invalid_json')
})

test('a key does something once, and only for the same call', async () => {
    const key = { 'Idempotency-Key': 'one' }
    const first = await ask(`POST ${orders}`, order, key)
    const second = await ask(`POST ${orders}`, order, key)
    expect(second.body).toEqual(first.body)
    expect(first.headers.get('idempotent-replayed')).toBeNull()
    expect(second.headers.get('idempotent-replayed')).toBe('true')
    const other = await ask(`POST ${orders}`, { ...order, quantity: '2' }, key)
    expect(other.body.code).toBe('idempotency_key_reused')
    expect(mock.at('traderspost').broker.orders()).toHaveLength(1)
})

test('says which field of an order the broker does not take', async () => {
    const trailing = { ...order, order_type: 'trailing_stop' }
    const answer = await ask(`POST ${orders}`, trailing)

    expect(answer).toMatchObject({
        status: 422,
        body: { code: 'order_refused', errors: [{ field: 'order_type' }] },
    })
})

test('every answer says how many calls are left', async () => {
    const { headers } = await ask('GET account')

    expect(Number(headers.get('ratelimit-remaining'))).toBeLessThan(
        Number(headers.get('ratelimit-limit')),
    )
})

test('with real hours the clock and the calendar of a market go together', async () => {
    mock.play('market-hours')
    const clock = (await ask('GET market/clock?asset_class=us_equity')).body
    const { data } = (await ask('GET market/calendar?asset_class=us_equity'))
        .body
    const opens = data.map(
        ({ core_start }: { core_start: string }) => core_start,
    )

    expect(opens).toContain(clock.next_market_open)
})
