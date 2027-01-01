// What the mock can be like, and how to go from one to another while an app runs.
import { createClient } from '@traderspost/sdk'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { SCENARIOS } from '../src/index.ts'
import { type Mock, startMock } from '../src/server.ts'
import { call } from './call.ts'

let mock: Mock

beforeEach(async () => {
    mock = await startMock()
})
afterEach(() => mock.close())

const ask = (what: string, body?: unknown) => call(mock, what, body)
const order = {
    symbol: 'AAPL',
    side: 'buy',
    order_type: 'market',
    quantity: '9',
}
/** The answer to an order in the first account. */
const sent = () =>
    ask(`POST connection-accounts/${mock.accounts[0]?.id}/orders`, order)

test('each has a name of its own and one or two sentences about it', () => {
    const names = SCENARIOS.map(({ name }) => name)

    expect(new Set(names).size).toBe(names.length)
    for (const { name, title, description } of SCENARIOS) {
        expect(name).toMatch(/^[a-z-]+$/)
        expect(title).not.toBe('')
        expect(description).toMatch(/\.$/)
    }
})

test('can be listed and chosen without a token, while it runs', async () => {
    const nobody = { url: mock.url, token: '' }
    const { body } = await call(nobody, 'GET /mock/scenarios')
    expect(body).toMatchObject({ current: 'default', scenarios: SCENARIOS })

    const chosen = await call(nobody, 'PUT /mock/scenario', {
        name: 'no-broker',
    })
    expect(chosen.body.current).toBe('no-broker')
    expect(mock.scenario.name).toBe('no-broker')
    expect((await ask('GET connection-accounts')).body.data).toEqual([])

    const wrong = await call(nobody, 'PUT /mock/scenario', { name: 'party' })
    expect(wrong).toMatchObject({
        status: 422,
        body: { errors: [{ field: 'name' }] },
    })
    expect(mock.scenario.name).toBe('no-broker')
})

test('the option and the environment choose the first one', async () => {
    const own = await startMock({ scenario: 'crash' })
    expect(own.scenario.name).toBe('crash')
    await own.close()
    await expect(startMock({ scenario: 'party' })).rejects.toThrow(/"party"/)
})

test('what was done stays when only something goes wrong, and is gone after a reset', async () => {
    await sent()
    mock.play('read-only')
    const { broker } = mock.at('traderspost')
    expect(broker.position('AAPL')?.quantity).toBe('9')
    expect((await sent()).body.code).toBe('insufficient_scope')

    mock.play('default')
    expect((await sent()).status).toBe(201)
    mock.reset()
    expect(mock.at('traderspost').broker.positions()).toEqual([])
})

test.each([
    ['api-down', 503, 'service_unavailable'],
    ['billing-stopped', 402, 'billing_required'],
    ['sign-in-expired', 401, 'invalid_token'],
    ['broker-down', 502, 'broker_request_failed'],
    ['orders-rejected', 422, 'order_rejected'],
    ['daily-limit', 409, 'entry_locked'],
])('an order in %s is a %i %s', async (name, status, code) => {
    mock.play(name)

    expect(await sent()).toMatchObject({ status, body: { code } })
})

test.each([
    ['market-closed', 'accepted'],
    ['halted', 'accepted'],
    ['partial-fills', 'partially_filled'],
    ['orders-wait', 'new'],
])('an order in %s is %s', async (name, status) => {
    mock.play(name)

    expect((await sent()).body.result.order.status).toBe(status)
})

test('a person signs in again after the sign-in is over', async () => {
    const signIn = async () => {
        const back = 'http://localhost/back'
        const page = await fetch(
            `${mock.url}/oauth/authorize?redirect_uri=${back}&scope=read:account&code_challenge=47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU`,
        )
        const code = /code=([\w-]+)/.exec(await page.text())?.[1] ?? ''
        const answer = await fetch(`${mock.url}/oauth/token`, {
            method: 'POST',
            body: new URLSearchParams({ code, redirect_uri: back }),
        })

        return (await answer.json()).access_token as string
    }
    const statusWith = async (token: string) =>
        (await call({ url: mock.url, token }, 'GET account')).status
    const old = await signIn()
    expect(await statusWith(old)).toBe(200)
    mock.play('sign-in-expired')

    expect(await statusWith(old)).toBe(401)
    expect(await statusWith(await signIn())).toBe(200)
})

test('too many calls are told how long to wait', async () => {
    mock.play('rate-limited')
    const answers = []
    for (let i = 0; i < 6; i++) {
        answers.push(await ask('GET account'))
    }
    expect(answers.map(({ status }) => status)).toEqual([
        200, 200, 200, 200, 200, 429,
    ])
    expect(Number(answers[5]?.headers.get('retry-after'))).toBeGreaterThan(0)
})

test('calls fail for a while and then work again', async () => {
    mock.play('api-errors')
    const statuses = []
    for (let i = 0; i < 9; i++) {
        statuses.push((await ask('GET account')).status)
    }
    expect(statuses).toEqual([200, 200, 200, 200, 500, 500, 500, 500, 200])
})

test('there is something of everything, in every state', async () => {
    mock.play('everything')
    const ids = mock.accounts.filter(({ isOn }) => isOn)
    const orders = ids.flatMap(({ broker }) => broker.orders())
    const states = new Set(orders.map(({ status }) => status))
    const kinds = ids.flatMap(({ broker }) =>
        broker.positions().map(one => one.asset_class),
    )
    const trades = (await ask('GET trades?limit=100')).body.data

    expect([...states].toSorted()).toEqual([
        'canceled',
        'expired',
        'filled',
        'new',
        'partially_filled',
        'rejected',
        'replaced',
    ])
    expect([...new Set(kinds)].toSorted()).toEqual([
        'crypto',
        'forex',
        'futures',
        'option',
        'us_equity',
    ])
    expect(
        new Set(trades.map(({ status }: { status: string }) => status)),
    ).toEqual(
        new Set([
            'new',
            'submitted',
            'failed',
            'rejected',
            'ignored',
            'rejected_by_user',
        ]),
    )
})

test('a losing day is one in the results too', async () => {
    mock.play('losing-day')
    const { body } = await ask('GET analytics/summary?date_range=today')
    const changes = mock.accounts.map(({ broker }) => {
        const { equity, previous_equity: before } = broker.account()

        return Number(equity) - Number(before)
    })

    expect(Number(body.metrics.net_pnl)).toBeLessThan(-5_000)
    expect(Math.max(...changes)).toBeLessThan(0)
})

test('there are thousands of trades in many accounts', async () => {
    mock.play('many-accounts')
    const { body } = await ask('GET analytics/summary?date_range=all_time')

    expect(mock.accounts).toHaveLength(40)
    expect(body.metrics.trade_count).toBeGreaterThan(5_000)
})

test('a stream that is open goes on in the next scenario', async () => {
    const client = createClient({ baseUrl: mock.url, token: mock.token })
    const stream = client.stream({
        subscriptions: [{ channels: ['positions'] }],
    })
    const seen: unknown[] = []
    const isDone = new Promise<void>(resolve =>
        stream.on('subscribed', ({ accounts }) => {
            seen.push(accounts?.length)
            if (seen.length === 1) {
                mock.play('new-person')
            } else {
                resolve()
            }
        }),
    )
    const running = stream.start()
    await isDone
    stream.close()
    await running

    expect(seen).toEqual([5, 1])
})
