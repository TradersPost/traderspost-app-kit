// A stand-in for the TradersPost API, for trying an app without an account and for its tests. Everything in it is invented and gone when it stops.

import { readFileSync } from 'node:fs'
import {
    createServer,
    type IncomingMessage,
    type Server,
    type ServerResponse,
} from 'node:http'
import type { AddressInfo } from 'node:net'
import { MockAnalytics, WrongFilter } from './analytics.ts'
import { MockBroker, type MockOrder, Refused, type Start } from './broker.ts'
import {
    ALPACA,
    BROKERS,
    COINBASE,
    channelsOf,
    type MockBrokerInfo,
    TRADERSPOST,
    TRADESTATION,
    TRADOVATE,
} from './brokers.ts'
import {
    barsBefore,
    expirations,
    LISTINGS,
    type Listing,
    listingOf,
    type Market,
    priceAt,
    quoteOf,
    setMarket,
    strikesOf,
} from './market.ts'
import { MockOAuth, TOKEN } from './oauth.ts'
import { planOf, problemOfSignal, strategiesOf } from './strategies.ts'
import { CUSTOMER, MockStreams, type StreamedAccount } from './stream.ts'

const HOST = '127.0.0.1'

/** What the mock answers when it does not do what is asked. */
class Problem extends Error {
    readonly status: number
    readonly code: string
    readonly field: string | undefined

    constructor(status: number, code: string, message: string, field?: string) {
        super(message)
        this.status = status
        this.code = code
        this.field = field
    }
}

interface Call {
    method: string
    /** The parts of the path after `/v1`. */
    path: string[]
    query: URLSearchParams
    body: Record<string, unknown>
    scopes: string[]
    /** Of a call that may only be done once. */
    key: string | undefined
}

/** An account to start with. */
export interface MockAccount extends Start {
    /** The slug of its broker: `traderspost`, `coinbase`, `alpaca`, `ts` for TradeStation, or `tradovate`. */
    broker: string
    mode: 'paper' | 'live'
    /** What the customer calls it. The broker and the mode when it is left out. */
    name?: string
}

/** One account at each broker, two of them with real money, as far as anything here is real. */
export const ACCOUNTS: MockAccount[] = [
    { broker: TRADERSPOST.slug, mode: 'paper' },
    { broker: COINBASE.slug, mode: 'live' },
    { broker: ALPACA.slug, mode: 'paper' },
    { broker: TRADESTATION.slug, mode: 'live' },
    { broker: TRADOVATE.slug, mode: 'paper' },
]

export interface MockOptions {
    /** 0 takes one that is free. */
    port?: number
    /** How many seconds an access token lasts. */
    tokenLifetime?: number
    /** `ACCOUNTS` when it is left out. An empty list is a customer without any. */
    accounts?: MockAccount[]
    /** The address that apps see, when something stands in front of the mock. `MOCK_URL` in the environment when it is left out. */
    url?: string
    /** Another time, or prices that were real once. `MOCK_FROM`, `MOCK_SPEED` and `MOCK_RECORDINGS`, a file, in the environment when it is left out. */
    market?: Market
}

export interface Mock {
    url: string
    /** Signs in without a page: a token that may do everything here. */
    token: string
    /** The accounts, to look at and to change what is in them. */
    accounts: StreamedAccount[]
    /** The first account at a broker. */
    at: (broker: string) => StreamedAccount
    /** One more result in Analytics, of a trade that closed just now in the first account at a broker. The stream tells of it. */
    addResult: (broker: string) => void
    close: () => Promise<void>
}

export async function startMock({
    port = 0,
    tokenLifetime = 3_600,
    accounts: asked = ACCOUNTS,
    url: shown = process.env.MOCK_URL,
    market = marketOf(process.env),
}: MockOptions = {}): Promise<Mock> {
    setMarket(market)
    // Before anything listens, as an account can be wrong.
    const accounts = asked.map(accountOf)
    const server = createServer(
        {
            // Java offers HTTP/2 with an Upgrade header on calls that are not streams.
            shouldUpgradeCallback: ({ headers }) =>
                headers.upgrade?.toLowerCase() === 'websocket',
        },
        (request, response) => {
            answer(request, response).catch((error: unknown) => {
                console.error(error)
                response.writeHead(500).end()
            })
        },
    )
    await new Promise<void>((resolve, reject) => {
        server.once('error', reject)
        server.listen(port, HOST, resolve)
    })
    const url =
        shown ?? `http://${HOST}:${(server.address() as AddressInfo).port}`
    const oauth = new MockOAuth(url, tokenLifetime)
    const streams = new MockStreams(accounts)
    const api = new Api(accounts, streams, url)
    server.on('upgrade', (request, socket, head) =>
        streams.upgrade(request, socket, head),
    )

    function accountOf(
        { broker, mode, name, ...start }: MockAccount,
        index: number,
    ): StreamedAccount {
        const info = BROKERS.find(({ slug }) => slug === broker)
        if (info === undefined) {
            const known = BROKERS.map(({ slug }) => slug).join(', ')
            throw new Error(
                `The mock has no broker "${broker}", only ${known}.`,
            )
        }
        const account: StreamedAccount = {
            id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
            mode,
            slug: info.slug,
            name: name ?? `${info.name} ${mode === 'live' ? 'Live' : 'Paper'}`,
            broker: new MockBroker(
                change => streams.changed(account, change),
                start,
            ),
        }

        return account
    }

    function at(broker: string): StreamedAccount {
        const account = accounts.find(({ slug }) => slug === broker)
        if (account === undefined) {
            throw new Error(`The mock has no account at ${broker}.`)
        }

        return account
    }

    async function answer(
        request: IncomingMessage,
        response: ServerResponse,
    ): Promise<void> {
        response.setHeader('Access-Control-Allow-Origin', '*')
        response.setHeader(
            'Access-Control-Allow-Headers',
            'Authorization, Content-Type, Idempotency-Key, X-Request-Id',
        )
        response.setHeader(
            'Access-Control-Allow-Methods',
            'GET, POST, PATCH, DELETE, OPTIONS',
        )
        const json = (status: number, body: unknown) => {
            response.writeHead(status, { 'Content-Type': 'application/json' })
            response.end(JSON.stringify(body))
        }
        if (request.method === 'OPTIONS') {
            response.writeHead(204).end()

            return
        }
        const { pathname, searchParams } = new URL(request.url ?? '/', url)
        const text = await bodyOf(request)
        if (pathname === '/favicon.ico') {
            // A browser asks for it at the sign-in, without a token.
            response.writeHead(204).end()
        } else if (
            pathname.startsWith('/.well-known/oauth-authorization-server')
        ) {
            json(200, oauth.metadata)
        } else if (pathname === '/oauth/register') {
            json(201, { client_id: 'mock-client', ...JSON.parse(text) })
        } else if (pathname === '/oauth/authorize') {
            const page = oauth.page(searchParams)
            response.writeHead(page === null ? 400 : 200, {
                'Content-Type': 'text/html; charset=utf-8',
            })
            response.end(
                page ?? 'The mock only signs in to apps on this computer.',
            )
        } else if (pathname === '/oauth/token') {
            const { status, body } = oauth.token(new URLSearchParams(text))
            json(status, body)
        } else if (pathname === '/oauth/revoke') {
            oauth.revoke(new URLSearchParams(text).get('token'))
            response.writeHead(200).end()
        } else {
            const token = request.headers.authorization?.slice(7) ?? ''
            try {
                const scopes = oauth.scopesOf(token)
                if (scopes === null) {
                    throw new Problem(
                        401,
                        'unauthorized',
                        'The token is not valid.',
                    )
                }
                const key = request.headers['idempotency-key']
                const call = {
                    method: request.method ?? 'GET',
                    path: pathname.split('/').slice(2).map(decodeURIComponent),
                    query: searchParams,
                    body: text === '' ? {} : JSON.parse(text),
                    scopes,
                    key: typeof key === 'string' ? key : undefined,
                }
                json(statusOf(call), api.call(call))
            } catch (error) {
                const problem = problemOf(error)
                json(problem.status, {
                    type: 'about:blank',
                    title: problem.message,
                    status: problem.status,
                    code: problem.code,
                    detail: problem.message,
                    ...(problem.field === undefined
                        ? {}
                        : {
                              errors: [
                                  {
                                      field: problem.field,
                                      message: problem.message,
                                  },
                              ],
                          }),
                })
            }
        }
    }

    return {
        url,
        token: TOKEN,
        accounts,
        at,
        addResult: broker => {
            api.analytics.add(at(broker))
            streams.analyticsChanged()
        },
        close: () => close(server, streams),
    }
}

/** So that whoever starts an app can set these, and the app does not have to know. */
const marketOf = ({
    MOCK_FROM: from,
    MOCK_SPEED: speed,
    MOCK_RECORDINGS: file,
}: NodeJS.ProcessEnv): Market => ({
    ...(from && { from }),
    ...(speed && { speed: Number(speed) }),
    ...(file && { recordings: JSON.parse(readFileSync(file, 'utf8')) }),
})

const close = (server: Server, streams: MockStreams): Promise<void> =>
    new Promise(resolve => {
        streams.close()
        server.close(() => resolve())
        server.closeAllConnections()
    })

async function bodyOf(request: IncomingMessage): Promise<string> {
    let body = ''
    for await (const part of request) {
        body += part
    }

    return body
}

function problemOf(error: unknown): Problem {
    if (error instanceof Problem) {
        return error
    }
    if (error instanceof WrongFilter) {
        return new Problem(422, 'validation_failed', error.message, error.field)
    }
    if (error instanceof Refused) {
        return new Problem(422, 'order_rejected', error.message, error.field)
    }
    throw error
}

const page = (data: unknown[]) => ({
    data,
    pagination: { limit: 100, has_more: false, next_cursor: null },
})
const preview = (what: Record<string, unknown>) => ({
    dry_run: true,
    result: null,
    preview: what,
})
const submitted = (what: Record<string, unknown>) => ({
    dry_run: false,
    preview: null,
    result: { status: 'submitted', ...what },
})
const missing = () => new Problem(404, 'not_found', 'There is no such thing.')
const isDryRun = ({ query }: Call) => query.get('dry_run') === 'true'
/** Something new, an order or a streaming session, is a 201. A preview makes nothing. */
const statusOf = (call: Call) =>
    call.method === 'POST' && !isDryRun(call) ? 201 : 200
/** What the real API may well have. */
const notInMock = ({ method, path }: Call) =>
    new Problem(
        501,
        'not_in_mock',
        `The mock does not have ${method} /v1/${path.join('/')}.`,
    )

function only<Item>(item: Item | undefined): Item {
    if (item === undefined) {
        throw missing()
    }

    return item
}

/** The filters that have another name than the field they look at. */
const FILTERS: Record<string, string> = {
    broker: '',
    broker_slug: 'broker',
    active: 'enabled',
}

/** One of them when an id is asked for, or else those that fit the filters. A filter by what the items do not have is left out. */
function read(
    items: readonly { id: string }[],
    id: string,
    query: URLSearchParams,
) {
    if (id !== '') {
        return only(items.find(one => one.id === id))
    }
    const fits = (item: object) =>
        Object.entries(item).every(([field, value]) => {
            const wanted = query.get(FILTERS[field] ?? field)
            if (wanted === null) {
                return true
            }

            return field === 'name'
                ? String(value).toLowerCase().includes(wanted.toLowerCase())
                : String(value) === wanted
        })

    return page(items.filter(fits))
}

/** The scope to read each of them. All others are `read:trading`, also the list of the accounts. */
const READ_SCOPES: Record<string, string> = {
    account: 'read:account',
    brokers: 'read:account',
    analytics: 'read:analytics',
}

function mustRead(group: string | undefined, scopes: string[]): void {
    const scope = READ_SCOPES[group ?? ''] ?? 'read:trading'
    if (!scopes.includes(scope)) {
        throw new Problem(
            403,
            'insufficient_scope',
            `This credential needs the ${scope} scope for this request.`,
        )
    }
}

class Api {
    readonly analytics: MockAnalytics
    #accounts: StreamedAccount[]
    #streams: MockStreams
    #url: string
    #automation: ReturnType<typeof strategiesOf>
    /** What was answered to a call that may only be done once. */
    #done = new Map<string, unknown>()

    constructor(
        accounts: StreamedAccount[],
        streams: MockStreams,
        url: string,
    ) {
        this.#accounts = accounts
        this.#streams = streams
        this.#url = url
        this.#automation = strategiesOf(accounts, BROKERS, url)
        const [strategy] = this.#automation.strategies
        this.analytics = new MockAnalytics(accounts, strategy, url)
    }

    call(call: Call): unknown {
        const [group, id = '', ...rest] = call.path
        const { query } = call
        if (call.method === 'GET') {
            mustRead(group, call.scopes)
        }
        if (group === 'connection-accounts' && rest.length > 0) {
            return this.#inAccount(this.#account(id), rest, call)
        }
        if (call.method === 'POST' && group === 'streaming') {
            return this.#session()
        }
        if (call.method === 'POST' && group === 'signals' && id === '') {
            return this.#signal(call)
        }
        if (call.method !== 'GET') {
            throw notInMock(call)
        }
        if (group === 'analytics') {
            return this.#results(id, rest, call)
        }
        const { strategies, webhook, subscriptions, signals, trades } =
            this.#automation
        const [detail] = rest
        switch (detail === undefined ? group : `${group}/${detail}`) {
            case 'account':
                return ACCOUNT
            case 'brokers':
                return read(BROKERS.map(brokerOf), id, query)
            case 'brokers/capabilities':
                return capabilitiesOf(id, query.get('asset_class') ?? '')
            case 'connections':
                return read(this.#accounts.map(loginOf), id, query)
            case 'connection-accounts':
                return read(this.#accounts.map(connectionOf), id, query)
            case 'market-data/bars':
                return barsOf(query)
            case 'tickers':
                return id === ''
                    ? page(tickersOf(query))
                    : read(tickersOf(new URLSearchParams()), id, query)
            case 'strategies':
                return read(strategies, id, query)
            case 'strategies/webhook':
                read(strategies, id, query)

                return webhook
            case 'strategies/access':
                read(strategies, id, query)

                return page([])
            case 'subscriptions':
                return read(subscriptions, id, query)
            case 'signals':
                return read(signals, id, query)
            case 'trades':
                return read(trades, id, query)
            default:
                throw notInMock(call)
        }
    }

    /** Takes a signal and shows it in the list. It makes no order here. */
    #signal(call: Call): unknown {
        const { body, scopes, key } = call
        const { strategies, subscriptions } = this.#automation
        const payload = Object(body.payload) as Record<string, unknown>
        const isDry = isDryRun(call)
        const [subscription] = subscriptions
        const mode = subscription?.mode ?? 'paper'
        if (!scopes.includes(`write:trading:${mode}`)) {
            throw new Problem(
                403,
                'insufficient_scope',
                `This app may not trade in ${mode} accounts.`,
            )
        }
        const strategy = only(
            strategies.find(one => one.id === body.strategy_id),
        )
        const problem = problemOfSignal(payload, strategy.tickers)
        if (isDry) {
            return preview({
                valid: problem === null,
                errors: problem === null ? [] : [problem],
                payload,
                plan:
                    problem === null
                        ? planOf(strategy, subscription, payload)
                        : null,
            })
        }
        if (problem !== null) {
            throw new Problem(422, 'invalid_payload', problem.description)
        }
        const done = this.#done.get(key ?? '')
        if (done !== undefined) {
            return done
        }
        const result = submitted(this.#automation.take(payload))
        if (key !== undefined) {
            this.#done.set(key, structuredClone(result))
        }

        return result
    }

    #results(what: string, [id]: string[], call: Call): unknown {
        const { query } = call
        switch (what) {
            case 'summary':
                return this.analytics.summary(query)
            case 'cumulative-pnl':
                return this.analytics.cumulative(query)
            case 'calendar':
                return this.analytics.calendar(query)
            case 'breakdown':
                return this.analytics.breakdown(query)
            case 'trades':
                return id === undefined
                    ? this.analytics.trades(query)
                    : only(this.analytics.trade(id))
            default:
                throw notInMock(call)
        }
    }

    #account(id: string): StreamedAccount {
        return only(this.#accounts.find(one => one.id === id))
    }

    #session() {
        const endpoint = (name: string) => ({
            url: `${this.#url.replace('http', 'ws')}/stream/${name}`,
            ticket: this.#streams.ticket(),
            expires_at: new Date(Date.now() + 60_000).toISOString(),
        })

        return {
            subprotocol: 'traderspost.v1',
            endpoints: {
                market: endpoint('market'),
                trading: endpoint('trading'),
                events: endpoint('events'),
            },
            accounts: this.#accounts.map(({ id, mode, slug, name }) => ({
                connection_account_id: id,
                mode,
                broker_slug: slug,
                platform_broker_slug: slug,
                name,
                channels: channelsOf(slug),
            })),
            limits: {
                max_connections: 3,
                max_subscriptions: 25,
                max_symbols: 100,
                max_message_bytes: 16_384,
            },
        }
    }

    #inAccount(account: StreamedAccount, path: string[], call: Call): unknown {
        const [group, id = ''] = path
        const { query } = call
        if (call.method !== 'GET') {
            const known = {
                orders: id === '' ? ['POST', 'DELETE'] : ['PATCH', 'DELETE'],
                positions: ['DELETE'],
            }[group ?? '']
            if (!known?.includes(call.method)) {
                throw notInMock(call)
            }

            return this.#change(account, group, id, call)
        }
        switch (group) {
            case 'bars':
                return barsOf(query)
            case 'broker-account':
                return account.broker.account()
            case 'quote':
                if (infoOf(account.slug).isWithoutMarketData) {
                    throw new Problem(
                        422,
                        'broker_does_not_support_quotes',
                        'This broker does not support quotes.',
                    )
                }

                return quoteOf(query.get('symbol') ?? '') ?? unknownSymbol()
            case 'quotes': {
                const symbols = (query.get('symbols') ?? '').split(',')

                return {
                    data: symbols.map(quoteOf).filter(one => one !== null),
                    missing: symbols.filter(one => !listingOf(one)),
                }
            }
            case 'options':
                return id === 'expirations'
                    ? optionDates(query.get('symbol') ?? '')
                    : optionStrikes(query)
            case 'verification':
                return verificationOf(account)
            case 'positions':
                return id === ''
                    ? page(account.broker.positions())
                    : openPosition(account.broker, id)
            case 'orders':
                if (id !== '') {
                    return only(account.broker.order(id))
                }

                return page(
                    account.broker.orders({
                        isOnlyOpen: query.get('status') === 'open',
                        symbols:
                            query.get('symbols')?.split(',').filter(Boolean) ??
                            [],
                    }),
                )
            default:
                throw notInMock(call)
        }
    }

    /** What changes something: only looked at with `dry_run`, and done once for each key. */
    #change(
        { mode, broker }: StreamedAccount,
        group: string | undefined,
        id: string,
        call: Call,
    ): unknown {
        const { method, query, body, scopes, key } = call
        const isDry = isDryRun(call)
        if (!scopes.includes(`write:trading:${mode}`)) {
            throw new Problem(
                403,
                'insufficient_scope',
                `This app may not trade in ${mode} accounts.`,
            )
        }
        const done = this.#done.get(key ?? '')
        if (done !== undefined) {
            return done
        }
        const result =
            group === 'positions'
                ? closing(broker, id, isDry)
                : method === 'POST'
                  ? sending(broker, mode, body, isDry)
                  : method === 'PATCH'
                    ? changing(broker, id, body, isDry)
                    : canceling(broker, id, query, isDry)
        if (!isDry && key !== undefined) {
            this.#done.set(key, structuredClone(result))
        }

        return result
    }
}

function sending(
    broker: MockBroker,
    mode: string,
    body: Record<string, unknown>,
    isDry: boolean,
) {
    if (!isDry) {
        return submitted({ order: broker.send(body), warnings: [] })
    }
    const order = broker.draft(body)
    const price = Number(
        order.limit_price ?? order.stop_price ?? priceAt(order.symbol),
    )
    const worth = Number(listingOf(order.symbol)?.pointValue ?? 1)

    return preview({
        mode,
        order,
        estimated: {
            price: String(price),
            quantity: order.quantity,
            notional: (price * worth * Number(order.quantity)).toFixed(2),
        },
        warnings: [],
        blocked_by: [],
    })
}

function openOrder(broker: MockBroker, id: string): MockOrder {
    const order = broker.order(id)
    if (order === undefined) {
        throw missing()
    }
    if (!['new', 'held'].includes(order.status)) {
        throw new Problem(422, 'order_not_open', 'This order is over.')
    }

    return order
}

function changing(
    broker: MockBroker,
    id: string,
    body: Record<string, unknown>,
    isDry: boolean,
) {
    const order = openOrder(broker, id)
    if (isDry) {
        return preview({
            previous_order_id: id,
            order: MockBroker.changed(order, body),
            warnings: [],
        })
    }

    return submitted({
        previous_order_id: id,
        order_id: id,
        has_new_order_id: false,
        order: broker.modify(order, body),
        warnings: [],
    })
}

function canceling(
    broker: MockBroker,
    id: string,
    query: URLSearchParams,
    isDry: boolean,
) {
    if (id !== '') {
        const order = openOrder(broker, id)
        if (isDry) {
            return preview({ would_cancel: order })
        }
        broker.cancel(order)

        return submitted({ canceled_order_id: id })
    }
    const listed = (name: string) =>
        query.get(name)?.split(',').filter(Boolean) ?? []
    const classes = listed('asset_classes')
    const orders = broker
        .orders({ isOnlyOpen: true, symbols: listed('symbols') })
        .filter(
            order =>
                classes.length === 0 || classes.includes(order.asset_class),
        )
    if (isDry) {
        return preview({ would_cancel: orders, count: orders.length })
    }
    for (const order of orders) {
        broker.cancel(order)
    }

    return submitted({
        complete: true,
        stopped: false,
        canceled_order_ids: orders.map(order => order.id),
        failed: [],
        unknown_order_ids: [],
        not_attempted_order_ids: [],
    })
}

function openPosition(broker: MockBroker, symbol: string) {
    const position = broker.position(symbol)
    if (position === undefined) {
        throw new Problem(
            404,
            'position_not_found',
            'There is no open position in it.',
        )
    }

    return position
}

function closing(broker: MockBroker, symbol: string, isDry: boolean) {
    if (symbol !== '') {
        const position = openPosition(broker, symbol)

        return isDry
            ? preview({ would_close: position })
            : submitted({ position, order: broker.close(symbol) })
    }
    const positions = broker.positions()

    return isDry
        ? preview({ would_close: positions, count: positions.length })
        : submitted({
              complete: true,
              stopped: false,
              closed: positions.map(position => ({
                  position,
                  order: broker.close(position.symbol),
              })),
              failed: [],
              unknown_symbols: [],
              not_attempted_symbols: [],
          })
}

function unknownSymbol(): never {
    throw new Problem(
        422,
        'unknown_symbol',
        'The mock does not have this symbol.',
        'symbol',
    )
}

function barsOf(query: URLSearchParams) {
    const symbol = query.get('symbol') ?? ''
    const listing = listingOf(symbol)
    if (listing === undefined || listing.assetClass === 'option') {
        unknownSymbol()
    }
    const timeframe = query.get('timeframe') ?? '1d'
    const end = query.get('end')
    const { bars, olderEnd } = barsBefore(
        listing,
        timeframe,
        Number(query.get('limit') ?? 500),
        end === null ? undefined : Date.parse(end),
    )

    return {
        symbol,
        asset_class: listing.assetClass,
        timeframe,
        session: listing.assetClass === 'us_equity' ? 'regular' : 'continuous',
        data: bars,
        older_end: olderEnd,
    }
}

function optionDates(root: string) {
    const isListed = listingOf(root)?.assetClass === 'us_equity'
    const data = isListed
        ? expirations().map(one => ({ ...one, roots: [root] }))
        : []

    return { data, total: data.length, truncated: false }
}

function optionStrikes(query: URLSearchParams) {
    const data = strikesOf(
        query.get('symbol') ?? '',
        query.get('expiration_date') ?? '',
        query.get('option_type') === 'put' ? 'put' : 'call',
        Number(query.get('strike_count') ?? 12),
    )

    return { data, total: 100, truncated: true }
}

function tickersOf(query: URLSearchParams) {
    const typed = (query.get('query') ?? '').toUpperCase()
    const assetClass = query.get('asset_class')
    const fits = ({ symbol, about, contract = '' }: Listing) =>
        symbol.startsWith(typed) ||
        contract.startsWith(typed) ||
        about.toUpperCase().includes(typed)

    return LISTINGS.filter(
        one =>
            fits(one) && (assetClass === null || one.assetClass === assetClass),
    ).map((one, i) => ({
        id: `00000000-0000-4000-9000-${String(i).padStart(12, '0')}`,
        name: one.symbol,
        asset_class: one.assetClass,
        exchange: 'MOCK',
        status: 'active',
        description: one.about,
        expiration_date: null,
        point_value: one.pointValue,
        min_move: one.minMove,
        current_contract:
            one.contract === undefined
                ? null
                : {
                      id: `00000000-0000-4000-9001-${String(i).padStart(12, '0')}`,
                      name: one.contract,
                      expiration_date: lastDayOf(one.contract),
                  },
        next_contract: null,
    }))
}

/** The third Friday of the month of a quarterly contract, as ESH2027. */
function lastDayOf(contract: string): string {
    const [, code = 'H', year] = /([HMUZ])(\d{4})$/.exec(contract) ?? []
    const month = 'HMUZ'.indexOf(code) * 3 + 2
    const first = new Date(Date.UTC(Number(year), month, 1)).getUTCDay()

    return new Date(Date.UTC(Number(year), month, 15 + ((12 - first) % 7)))
        .toISOString()
        .slice(0, 10)
}

const infoOf = (wanted: string): MockBrokerInfo => {
    const info = BROKERS.find(({ id, slug }) => [id, slug].includes(wanted))
    if (info === undefined) {
        throw missing()
    }

    return info
}

const brokerOf = ({ id, slug, name, orderTypes }: MockBrokerInfo) => ({
    id,
    slug,
    name,
    is_prop_firm: false,
    supports_oauth: true,
    modes: ['live', 'paper'],
    powered_by: [],
    asset_classes: Object.keys(orderTypes),
})

/** The customer. */
const ACCOUNT = {
    id: CUSTOMER,
    name: 'Mock account',
    status: 'paid',
    timezone: 'America/New_York',
    is_active: true,
}

const CONNECTED = '2026-01-02T15:00:00+00:00'

/** The login at the broker. Each has one account here, which has the same id. */
const loginOf = (account: StreamedAccount) => {
    const {
        connection_id: _,
        broker_account_id,
        display_account_id,
        enabled,
        ...one
    } = connectionOf(account)

    return {
        ...one,
        active: true,
        expired: false,
        expiring_soon: false,
        trouble_connecting: false,
        reconnect_required: false,
        next_steps: [],
        accounts: [
            {
                id: one.id,
                name: one.name,
                mode: one.mode,
                enabled,
                broker_account_id,
                display_account_id,
                entry_locked: false,
                entry_lock_until: null,
            },
        ],
        expires_at: null,
        refreshed_at: CONNECTED,
        created_at: CONNECTED,
        updated_at: CONNECTED,
    }
}

function verificationOf(account: StreamedAccount) {
    const { buying_power: power, type } = account.broker.account()
    const { broker_account_id, display_account_id } = connectionOf(account)
    const classes = Object.keys(infoOf(account.slug).orderTypes)

    return {
        connection: loginOf(account),
        mode: account.mode,
        probe: {
            attempted: true,
            reachable: true,
            error: null,
            failure: null,
        },
        permissions: {
            connection_asset_classes: classes,
            account: {
                type,
                broker_account_id,
                display_account_id,
                asset_classes: classes,
                has_buying_power: Number(power.stock) > 0,
                stock_buying_power: power.stock,
                options_buying_power: power.options,
                day_trading_buying_power: power.day_trading,
                trading_blocked: false,
                account_blocked: false,
                transfers_blocked: null,
                trade_suspended_by_user: null,
                shorting_enabled: null,
                pattern_day_trader: null,
                options_approved_level: null,
            },
        },
        next_steps: [],
    }
}

const connectionOf = ({ id, mode, slug, name }: StreamedAccount) => ({
    id,
    name,
    mode,
    enabled: true,
    broker_account_id: `DEMO-${mode.toUpperCase()}`,
    display_account_id: `DEMO-${mode.toUpperCase()}`,
    entry_locked: false,
    entry_lock_until: null,
    connection_id: id,
    broker_id: infoOf(slug).id,
    broker: infoOf(slug).name,
    broker_slug: slug,
    platform_broker_slug: slug,
})

function capabilitiesOf(brokerId: string, assetClass: string) {
    const info = infoOf(brokerId)
    const orderTypes = info.orderTypes[assetClass] ?? []
    const { modes, asset_classes: classes, ...broker } = brokerOf(info)
    const charted = info.isWithoutMarketData ? [] : classes
    // Of the brokers here only the paper one of TradersPost sells coins that are not held.
    const canShort = assetClass !== 'crypto' || info.slug === 'traderspost'

    return {
        ...broker,
        modes,
        asset_classes: classes,
        supports_shorting: canShort,
        supports_fractional: assetClass === 'crypto',
        supports_quotes: !info.isWithoutMarketData,
        supports_trailing_stop: orderTypes.includes('trailing_stop'),
        bracket_orders_enabled: info.brackets.includes(assetClass),
        supported_order_types: orderTypes,
        supported_entry_order_types: orderTypes,
        supported_short_order_types: canShort ? orderTypes : [],
        time_in_forces: info.durations,
        default_time_in_force: info.durations[0],
        order_classes: ['simple', 'bracket', 'oto'],
        extended_hours: false,
        options_support: 'option' in info.orderTypes,
        index_options_support: false,
        futures_support: 'futures' in info.orderTypes,
        trailing_stop_leg_support: false,
        supported_modify_fields: [
            'quantity',
            'limit_price',
            'stop_price',
            'trail_amount',
            'trail_percent',
            'time_in_force',
        ],
        supported_modify_time_in_forces: info.durations,
        non_modifiable_order_statuses: [],
        non_modifiable_order_types: [],
        modify_returns_new_order_id: false,
        fractional_max_decimals: 6,
        equity_includes_open_pl: true,
        netting_asset_classes: info.netting ?? [],
        supported_quote_currencies: [],
        supported_order_statuses: ['new', 'held', 'filled', 'canceled'],
        live_quote_asset_classes: charted,
        live_quote_modes: modes,
        delayed_live_quote_modes: [],
        live_trade_update_modes: modes,
        historical_bar_asset_classes: charted,
        live_bar_asset_classes: charted,
        modes_without_order_fees: [],
        default_mode: 'paper',
        requires_mode_choice: true,
        supports_both_modes: true,
    }
}
