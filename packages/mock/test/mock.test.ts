// The mock behind the real SDK: what it answers is read by the SDK as an answer of TradersPost is.
import { once } from 'node:events'
import { request } from 'node:http'
import {
    createClient,
    OAuth,
    parseCallback,
    Scope,
    type TradersPostClient,
    withMetadata,
} from '@traderspost/sdk'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { type Mock, startMock } from '../src/server.ts'

let mock: Mock
let client: TradersPostClient
let id: string

beforeEach(async () => {
    mock = await startMock()
    client = createClient({
        baseUrl: mock.url,
        token: mock.token,
    })
    id = mock.at('traderspost').id
})
afterEach(() => mock.close())

const buy = { symbol: 'BTC-USD', assetClass: 'crypto', side: 'buy' } as const

test('a preview sends nothing', async () => {
    const { order, estimated } = await client.orders.previewCreate({
        id,
        body: { ...buy, orderType: 'market', quantity: '0.5' },
    })

    expect(order?.id).toBeNull()
    expect(Number(estimated?.notional)).toBeGreaterThan(0)
    expect((await client.orders.list({ id })).data).toEqual([])
})

test('an entry that fills opens a position and starts its exits', async () => {
    await client.orders.create({
        id,
        body: {
            ...buy,
            orderType: 'market',
            quantity: '0.5',
            takeProfit: { limitPrice: '900000' },
            stopLoss: { stopPrice: '1' },
        },
    })
    const [position] = (await client.positions.list({ id })).data
    const [order] = (await client.orders.list({ id, status: 'open' })).data

    expect(position).toMatchObject({ side: 'long', quantity: '0.5' })
    expect(order?.status).toBe('filled')
    expect(order?.legs.map(({ status }) => status)).toEqual(['new', 'new'])
})

test('an order can be changed and canceled', async () => {
    const { order } = await client.orders.create({
        id,
        body: { ...buy, orderType: 'limit', quantity: '1', limitPrice: '10' },
    })
    const orderId = order.id ?? ''
    const changed = await client.orders.modify({
        id,
        orderId,
        body: { limitPrice: '20' },
    })
    await client.orders.cancel({ id, orderId })

    expect(changed.order.limitPrice).toBe('20')
    expect(mock.at('traderspost').broker.order(orderId)?.status).toBe(
        'canceled',
    )
})

test('cancels only the orders in the symbols that were asked for', async () => {
    const limit = {
        orderType: 'limit',
        quantity: '1',
        limitPrice: '1',
    } as const
    await client.orders.create({ id, body: { ...buy, ...limit } })
    await client.orders.create({
        id,
        body: {
            symbol: 'AAPL',
            assetClass: 'us_equity',
            side: 'buy',
            ...limit,
        },
    })
    await client.orders.cancelAll({ id, symbols: 'AAPL' })
    const { data } = await client.orders.list({ id, status: 'open' })

    expect(data.map(({ symbol }) => symbol)).toEqual(['BTC-USD'])
    await expect(
        client.positions.close({ id, symbol: 'AAPL' }),
    ).rejects.toMatchObject({ code: 'position_not_found' })
})

test('closing a position gets the account back to cash', async () => {
    await client.orders.create({
        id,
        body: { ...buy, orderType: 'market', quantity: '1' },
    })
    await client.positions.close({ id, symbol: 'BTC-USD' })
    const account = await client.connectionAccounts.getBrokerAccount({ id })

    expect((await client.positions.list({ id })).data).toEqual([])
    expect(account.equity).toBe(account.cash)
})

/** Goes through the sign-in as an app does: the page that asks, "Allow", and the code for a token. */
async function signIn(scopes: Scope[]): Promise<TradersPostClient> {
    const redirectUri = 'http://127.0.0.1:8899/'
    const metadata = await new OAuth({ baseUrl: mock.url }).discover()
    const oauth = new OAuth(
        withMetadata({ baseUrl: mock.url, clientId: 'mock-client' }, metadata),
    )
    const { url, state, codeVerifier } = await oauth.newAuthorizationRequest({
        redirectUri,
        scopes,
    })
    const page = await (await fetch(url)).text()
    const [, allow = ''] = /href="([^"]+)">Allow/.exec(page) ?? []
    const code = parseCallback(
        allow.replaceAll('&amp;', '&'),
        state,
        metadata.issuer,
    )
    const { accessToken } = await oauth.exchange({
        code,
        redirectUri,
        codeVerifier,
    })

    return createClient({ baseUrl: mock.url, token: accessToken })
}

test('live trading needs a permission of its own', async () => {
    const paper = await signIn([Scope.ReadTrading, Scope.WriteTradingPaper])
    const order = {
        id: mock.at('coinbase').id,
        body: { ...buy, orderType: 'market', quantity: '1' },
    } as const

    await expect(paper.orders.create(order)).rejects.toMatchObject({
        status: 403,
    })
    expect((await client.orders.create(order)).order.id).not.toBeNull()
})

test('reading needs the scope the API asks for, which for the list of accounts is that of trading', async () => {
    const app = await signIn([Scope.ReadAccount, Scope.ReadAnalytics])

    await expect(app.connectionAccounts.list()).rejects.toMatchObject({
        status: 403,
        message:
            'This credential needs the read:trading scope for this request.',
    })
    expect((await app.brokers.list()).data.length).toBeGreaterThan(0)
    await app.analytics.getSummary()
})

test('a test brings accounts of its own', async () => {
    const own = await startMock({
        accounts: [
            {
                broker: 'alpaca',
                mode: 'paper',
                cash: 5_000,
                positions: [
                    { symbol: 'AAPL', quantity: -10, averageEntryPrice: 200 },
                ],
            },
        ],
    })
    const at = createClient({ baseUrl: own.url, token: own.token })
    const { data } = await at.connectionAccounts.list()
    const positions = await at.positions.list({ id: own.at('alpaca').id })
    const account = await at.connectionAccounts.getBrokerAccount({
        id: own.at('alpaca').id,
    })
    await own.close()

    expect(data.map(({ brokerSlug }) => brokerSlug)).toEqual(['alpaca'])
    expect(positions.data).toMatchObject([
        {
            symbol: 'AAPL',
            side: 'short',
            quantity: '-10',
            averageEntryPrice: '200',
        },
    ])
    expect(Number(account.cash)).toBe(5_000)
})

test('says what is wrong with an account that cannot be', async () => {
    await expect(
        startMock({ accounts: [{ broker: 'none', mode: 'paper' }] }),
    ).rejects.toThrow('no broker "none"')
})

test('pages of bars join without a gap', async () => {
    const asked = { id, symbol: 'AAPL', timeframe: '5m' } as const
    const newest = await client.bars.list({ ...asked, limit: 100 })
    const older = await client.bars.list({
        ...asked,
        limit: 100,
        end: newest.olderEnd?.toISOString() ?? '',
    })
    const both = await client.bars.list({ ...asked, limit: 200 })
    const times = [...older.data, ...newest.data].map(({ time }) => +time)

    expect(times).toEqual(both.data.map(({ time }) => +time))
})

test('changes come over the stream, in order', async () => {
    const seen: string[] = []
    const stream = client.stream({
        subscriptions: [{ channels: ['orders', 'positions'], accounts: [id] }],
    })
    const isDone = new Promise<void>(resolve =>
        stream.on('*', event => {
            if (event.type === 'subscribed') {
                mock.at('traderspost').broker.send({
                    symbol: 'BTC-USD',
                    side: 'buy',
                    order_type: 'market',
                    quantity: '1',
                })
            } else if (event.type === 'order') {
                seen.push(
                    `${event.type} ${event.seq} ${event.data.order.status}`,
                )
            } else if (event.type === 'position') {
                seen.push(`${event.type} ${event.seq}`)
                resolve()
            }
        }),
    )
    const running = stream.start()
    await isDone
    stream.close()
    await running

    expect(seen).toEqual(['order 1 new', 'order 2 filled', 'position 1'])
})

test('the live messages say all that the SDK needs to read them', async () => {
    const seen = new Map<string, unknown>()
    const own = await startMock({
        accounts: [
            {
                broker: 'alpaca',
                mode: 'paper',
                positions: [{ symbol: 'AAPL', quantity: -10 }],
            },
        ],
    })
    const at = createClient({ baseUrl: own.url, token: own.token })
    const stream = at.stream({
        subscriptions: [{ channels: ['orders', 'positions'] }],
    })
    const isDone = new Promise<void>(resolve =>
        stream.on('*', event => {
            if (event.type === 'subscribed') {
                own.at('alpaca').broker.send({
                    symbol: 'AAPL',
                    side: 'sell',
                    order_type: 'market',
                    quantity: '5',
                })
            }
            seen.set(
                event.type === 'snapshot'
                    ? `snapshot ${event.channel}`
                    : event.type === 'order'
                      ? `order ${event.event}`
                      : event.type,
                event,
            )
            if (event.type === 'position') {
                resolve()
            }
        }),
    )
    const running = stream.start()
    await isDone
    stream.close()
    await running
    await own.close()

    expect(seen.get('subscribed')).toMatchObject({
        accounts: [
            {
                mode: 'paper',
                brokerSlug: 'alpaca',
                platformBrokerSlug: 'alpaca',
                state: 'active',
            },
        ],
    })
    expect(seen.get('snapshot positions')).toMatchObject({
        asOf: expect.any(Date),
        data: { positions: [{ quantity: '-10', marketValue: null }] },
    })
    expect([...seen.keys()]).toContain('order created')
    expect(seen.get('position')).toMatchObject({
        data: { position: { side: 'short', quantity: '-15', closed: false } },
    })
})

test('a subscription without accounts is for all of them', async () => {
    const told = new Set<string>()
    const stream = client.stream({ subscriptions: [{ channels: ['orders'] }] })
    const isDone = new Promise<void>(resolve =>
        stream.on('snapshot', ({ context }) => {
            told.add(context.connectionAccountId ?? '')
            if (told.size > 1) {
                resolve()
            }
        }),
    )
    const running = stream.start()
    await isDone
    stream.close()
    await running

    expect(told).toContain(id)
})

test('answers a call that offers HTTP/2, as the Java SDK does', async () => {
    const call = request(`${mock.url}/v1/account`, {
        headers: {
            Authorization: `Bearer ${mock.token}`,
            Connection: 'Upgrade, HTTP2-Settings',
            Upgrade: 'h2c',
            'HTTP2-Settings': 'AAEAAEAA',
        },
    }).end()
    const [response] = await once(call, 'response')
    response.resume()

    expect(response.statusCode).toBe(200)
})

test('signs in to a page and an app of this computer, and to nothing else', async () => {
    const mock = await startMock({ port: 0 })
    const statusOf = async (redirectUri: string) => {
        const page = new URL('/oauth/authorize', mock.url)
        page.searchParams.set('redirect_uri', redirectUri)

        return (await fetch(page)).status
    }

    expect(await statusOf('http://localhost:8899/')).toBe(200)
    expect(await statusOf('com.example.app://signed-in')).toBe(200)
    expect(await statusOf('https://example.com/')).toBe(400)
    expect(await statusOf('javascript://localhost/')).toBe(400)
    expect(await statusOf('')).toBe(400)
    await mock.close()
})

test('goes back at once when the app says that nobody is to be asked', async () => {
    const mock = await startMock({ port: 0 })
    const page = new URL('/oauth/authorize', mock.url)
    page.searchParams.set('redirect_uri', 'http://localhost:8899/')
    page.searchParams.set('state', 'mine')
    page.searchParams.set('prompt', 'none')
    const answer = await fetch(page, { redirect: 'manual' })
    const back = new URL(answer.headers.get('location') ?? '')

    expect(answer.status).toBe(302)
    expect(back.origin).toBe('http://localhost:8899')
    expect(back.searchParams.get('state')).toBe('mine')
    expect(back.searchParams.get('code')).toBeTruthy()
    await mock.close()
})
