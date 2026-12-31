import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { startMock } from '@traderspost/mock'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { PaperGate } from '../src/node.ts'

const TOKEN = 'token-of-nobody'
/** What the API says about an account, by its ID. */
const ACCOUNTS: Record<string, { status?: number; body: string }> = {
    paper: { body: '{"id":"paper","mode":"paper"}' },
    live: { body: '{"id":"live","mode":"live"}' },
    'without-mode': { body: '{"id":"without-mode"}' },
    'new-mode': { body: '{"id":"new-mode","mode":"demo"}' },
    capitals: { body: '{"id":"capitals","mode":"PAPER"}' },
    list: { body: '{"id":"list","mode":["paper"]}' },
    other: { body: '{"id":"live","mode":"paper"}' },
    nothing: { body: 'null' },
    broken: { body: 'mode: paper' },
    missing: { status: 404, body: '{"id":"missing","mode":"paper"}' },
    // An old connection with a paper and a live side under one ID.
    both: { status: 422, body: '{"code":"mode_required","mode":"paper"}' },
    moved: { status: 302, body: '{"id":"moved","mode":"paper"}' },
    down: { status: 500, body: '{"id":"down","mode":"paper"}' },
}

let api: Server
let apiUrl: string
let gate: PaperGate
let address: string
let got: string[]
let bodies: string[]

beforeAll(async () => {
    api = createServer(async (request, response) => {
        let body = ''
        for await (const part of request) {
            body += part
        }
        const { method, url = '', headers } = request
        if (headers.authorization !== `Bearer ${TOKEN}`) {
            response.writeHead(401).end()

            return
        }
        got.push(`${method} ${url}`)
        bodies.push(body)
        const id = /^\/v1\/connection-accounts\/([\w-]+)$/.exec(url)?.[1]
        const account = id === undefined ? undefined : ACCOUNTS[id]
        response
            .writeHead(account?.status ?? 200, {
                'Content-Type': 'application/json',
                ...(headers['x-http-method-override'] && {
                    'X-Request-Id': 'x',
                }),
            })
            .end(account?.body ?? '{"data":"yes"}')
    })
    await new Promise<void>(resolve => api.listen(0, '127.0.0.1', resolve))
    apiUrl = `http://127.0.0.1:${(api.address() as AddressInfo).port}`
    gate = new PaperGate({ token: () => TOKEN, api: apiUrl })
    address = await gate.listen()
})
afterAll(async () => {
    await gate.close()
    api.closeAllConnections()
    api.close()
})
beforeEach(() => {
    got = []
    bodies = []
})

const call = (
    method: string,
    path: string,
    body?: string,
    headers: Record<string, string> = {},
) =>
    fetch(address + path, {
        method,
        ...(body !== undefined && { body }),
        headers: { authorization: `Bearer ${gate.key}`, ...headers },
    })

test('a program reads, and trades in a paper account', async () => {
    const order = '{"mode":"paper","quantity":"1"}'
    const orders = '/v1/connection-accounts/paper/orders'
    expect((await call('GET', '/v1/account')).status).toBe(200)
    expect((await call('GET', '/v1/connection-accounts/live')).status).toBe(200)
    expect((await call('POST', '/v1/streaming/sessions', '{}')).status).toBe(
        200,
    )
    expect((await call('POST', `${orders}?mode=paper`, order)).status).toBe(200)
    expect(got.at(-1)).toBe(`POST ${orders}?mode=paper`)
    expect(bodies.at(-1)).toBe(order)
    expect((await call('PATCH', `${orders}/1`, '{}')).status).toBe(200)
    expect((await call('DELETE', orders)).status).toBe(200)
    const position = '/v1/connection-accounts/paper/positions/BTC-USD'
    expect((await call('DELETE', position)).status).toBe(200)
})

test.each(
    Object.keys(ACCOUNTS)
        .filter(id => id !== 'paper')
        .concat('unknown'),
)(
    'nothing is sent to the account "%s", which is not known to be paper',
    async id => {
        for (const [method, path] of [
            ['POST', 'orders'],
            ['POST', 'orders?mode=paper'],
            ['PATCH', 'orders/1'],
            ['DELETE', 'orders/1'],
            ['DELETE', 'orders'],
            ['DELETE', 'positions/AAPL'],
            ['DELETE', 'positions'],
        ] as const) {
            const url = `/v1/connection-accounts/${id}/${path}`
            const response = await call(
                method,
                url,
                method === 'DELETE' ? undefined : '{"mode":"paper"}',
            )
            expect(response.status, `${method} ${path}`).toBe(403)
            expect(await response.json()).toMatchObject({ code: 'paper_only' })
        }
        expect(new Set(got)).toEqual(
            new Set([`GET /v1/connection-accounts/${id}`]),
        )
    },
)

test('nothing is sent when it is not known what the account is', async () => {
    const down = new PaperGate({
        token: () => TOKEN,
        api: 'http://127.0.0.1:1',
    })
    const at = await down.listen()
    const response = await fetch(`${at}/v1/connection-accounts/paper/orders`, {
        method: 'POST',
        headers: { authorization: `Bearer ${down.key}` },
    })
    expect(response.status).toBe(403)
    await down.close()
})

const ORDERS = '/v1/connection-accounts/paper/orders'
test.each<[method: string, path: string, body?: string]>([
    ['POST', `${ORDERS}?mode=live`],
    ['POST', `${ORDERS}?mode=paper&mode=live`],
    ['POST', `${ORDERS}?mode[]=live`],
    ['POST', `${ORDERS}?%20mode=live`],
    ['POST', `${ORDERS}?mode%00=live`],
    ['POST', `${ORDERS}?m%6fde=live`],
    ['POST', ORDERS, '{"mode":"live"}'],
    ['POST', ORDERS, '{"m\\u006fde":"live"}'],
    ['POST', ORDERS, '{"mode":null}'],
    ['POST', ORDERS, '{"legs":[{"mode":"live"}]}'],
    ['POST', ORDERS, 'mode=live'],
    ['POST', '/v1/connection-accounts/paper%2f..%2flive/orders'],
    ['POST', `${ORDERS}/%2e%2e%2f%2e%2e%2flive%2forders`],
    ['POST', '//v1/connection-accounts/paper/orders'],
    ['POST', '/V1/connection-accounts/paper/orders'],
    ['POST', '/v1/connection-accounts/paper/enable'],
    ['POST', '/v1/connection-accounts/paper/reset'],
    ['PATCH', '/v1/connection-accounts/paper'],
    ['POST', '/v1/signals'],
    ['POST', '/v1/trades/1/approve'],
    ['POST', '/v1/strategies/1/rotate-webhook'],
    ['PATCH', '/v1/subscriptions/1'],
    ['DELETE', '/v1/connections/1'],
    ['GET', '/internal/x'],
    // With the address of a webhook a program could trade past the gate.
    ['GET', '/v1/strategies/1/webhook'],
    ['GET', '/v1/strategies/1/%77ebhook'],
])('%s %s %s does not get through', async (method, path, body) => {
    // The account is known to be paper by now.
    await call('DELETE', ORDERS)
    got = []
    expect((await call(method, path, body)).status).toBe(403)
    expect(got).toEqual([])
})

test('a header cannot turn a request into another one', async () => {
    const response = await call('GET', '/v1/account', undefined, {
        'x-http-method-override': 'DELETE',
    })
    expect(got).toEqual(['GET /v1/account'])
    expect(response.headers.has('x-request-id')).toBe(false)
})

test('only who has the key gets in, and the key is not the token', async () => {
    for (const authorization of ['', 'Bearer ', `Bearer ${TOKEN}`, gate.key]) {
        const response = await fetch(`${address}/v1/account`, {
            headers: { authorization },
        })
        expect(response.status).toBe(401)
        expect(await response.text()).not.toContain(TOKEN)
    }
    expect(got).toEqual([])
    expect(gate.key).not.toContain(TOKEN)
    expect(new PaperGate({ token: () => TOKEN }).key).not.toBe(gate.key)
})

test('without a sign-in the program is told so', async () => {
    const ended = new PaperGate({
        token: () => Promise.reject(new Error('It ended.')),
        api: apiUrl,
    })
    const response = await fetch(`${await ended.listen()}/v1/account`, {
        headers: { authorization: `Bearer ${ended.key}` },
    })
    expect(response.status).toBe(401)
    expect(await response.text()).toContain('Sign in to TradersPost again.')
    await ended.close()
})

test('it works with the accounts of the mock', async () => {
    const mock = await startMock({ port: 0 })
    const real = new PaperGate({ token: () => 'mock-token', api: mock.url })
    const at = await real.listen()
    const headers = {
        authorization: `Bearer ${real.key}`,
        'content-type': 'application/json',
        'idempotency-key': 'paper-gate-test',
    }
    const { data } = (await (
        await fetch(`${at}/v1/connection-accounts`, { headers })
    ).json()) as { data: { id: string; mode: string }[] }
    const order = async (mode: string) => {
        const id = data.find(one => one.mode === mode)?.id
        const url = `${at}/v1/connection-accounts/${id}/orders`
        const body = '{}'

        return (await fetch(url, { method: 'POST', headers, body })).status
    }
    expect(await order('live')).toBe(403)
    // The mock has something to say about an empty order, so it got there.
    expect([401, 403, 502]).not.toContain(await order('paper'))
    await Promise.all([real.close(), mock.close()])
})
