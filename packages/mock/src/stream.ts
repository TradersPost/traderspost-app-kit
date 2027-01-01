// The live streams of the mock: bars and quotes every second, the orders and positions of an account with every change, and what happens to signals,
// trades and results.
import { randomUUID } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import type { Duplex } from 'node:stream'
import { type WebSocket, WebSocketServer } from 'ws'
import { platformOf, type StreamedAccount } from './accounts.ts'
import { type Change, signed } from './broker.ts'
import { channelsOf } from './brokers.ts'
import {
    barNow,
    barsClosedSince,
    isOption,
    type Listing,
    listingOf,
    now,
    quoteOf,
    sessionOf,
} from './market.ts'

/** What the connection is opened with. */
const SUBPROTOCOL = 'traderspost.v1'
/** What the messages follow. */
const PROTOCOL = 'traderspost.stream.v1'
const SESSION = 15 * 60_000
const TICKET = 60_000
const HEARTBEAT = 15_000
/** The id of the TradersPost account. */
export const CUSTOMER = '00000000-0000-4000-b000-000000000001'
/** How long a client waits before it connects again after a goodbye. */
const AWAY = 250

const LIMITS = {
    max_subscriptions: 25,
    max_symbols: 100,
    max_message_bytes: 16_384,
}
const MOST_CONNECTIONS = 3

export type Endpoint = 'market' | 'trading' | 'events'

/** What each endpoint carries. The token needs `stream:` and its name for it. */
const CHANNELS: Record<Endpoint, readonly string[]> = {
    market: ['quotes', 'bars'],
    trading: ['orders', 'positions'],
    events: ['signals', 'trades', 'analytics'],
}

/** Why an account has no stream. */
export type Trouble = 'auth_failed' | 'upstream'

interface Ticket {
    endpoint: Endpoint
    owner: string
    expires: number
    isUsed: boolean
}

interface Subscription {
    id: string
    channels: string[]
    accounts: string[]
    sources: string[]
    symbols: string[]
    timeframe: string
    isExtended: boolean
    /** Only these, or all when there is none. */
    assetClasses: string[]
    events: string[]
}

interface Client {
    endpoint: Endpoint
    owner: string
    socket: WebSocket
    subscriptions: Map<string, Subscription>
    count: number
}

type Message = Record<string, unknown>

/** What the streams are about. It is another one when the mock starts over. */
export interface Streamed {
    accounts: readonly StreamedAccount[]
    tick: () => void
    troubleOf: (account: StreamedAccount) => Trouble | null
}

const contextOf = (account: StreamedAccount) => ({
    connection_account_id: account.id,
    mode: account.mode,
    broker_slug: account.slug,
    platform_broker_slug: platformOf(account),
})
const isOnNow = ({ isOn, login }: StreamedAccount) => isOn && login.isOn

/** Something in a command that is not right. */
class Wrong extends Error {
    readonly code: string
    readonly field: string | undefined

    constructor(code: string, message: string, field?: string) {
        super(message)
        this.code = code
        this.field = field
    }
}

const wrongField = (field: string, message: string) =>
    new Wrong('validation_failed', message, field)

export class MockStreams {
    #streamed: Streamed
    #server = new WebSocketServer({
        noServer: true,
        handleProtocols: () => SUBPROTOCOL,
        maxPayload: 1_000_000,
    })
    #clients = new Set<Client>()
    #tickets = new Map<string, Ticket>()
    /** The number of the last message, for each account and stream. */
    #seqs = new Map<string, number>()
    /** The accounts there were when the clients were last told. */
    #known: StreamedAccount[] = []
    #grants = 1
    #timer: ReturnType<typeof setInterval>
    #lastTick = now()
    /** No connection is taken. */
    isOff = false

    constructor(streamed: Streamed) {
        this.#streamed = streamed
        this.#known = streamed.accounts.filter(isOnNow)
        this.#timer = setInterval(() => this.#tick(), 1_000)
    }

    close(): void {
        clearInterval(this.#timer)
        for (const { socket } of this.#clients) {
            socket.terminate()
        }
        this.#server.close()
    }

    /** Streams something else from now on. All have to connect again. */
    show(streamed: Streamed): void {
        this.#streamed = streamed
        this.#known = streamed.accounts.filter(isOnNow)
        this.#seqs.clear()
        this.#lastTick = now()
        this.restart()
    }

    /** Ends every connection as a server does that goes away for a moment. */
    restart(): void {
        for (const client of this.#clients) {
            say(client, {
                type: 'goodbye',
                reason: 'going_away',
                reconnect_after_ms: AWAY,
            })
            client.socket.close(4503, 'going_away')
        }
    }

    /** Ends every connection without a word, as when the network is gone. */
    drop(): void {
        for (const { socket } of this.#clients) {
            socket.terminate()
        }
    }

    /** The connection to the brokers is gone for a moment: what happened in between is in a new snapshot. */
    interrupt(): void {
        for (const client of this.#clients) {
            for (const one of client.subscriptions.values()) {
                this.#status(client, one, 'reconnecting', 'upstream')
                this.#status(client, one, 'open')
                this.#snapshot(client, one, 'upstream_reconnected')
            }
        }
    }

    /** What an app opens its connections with: one for each endpoint that its token allows. */
    session(url: string, scopes: readonly string[], owner: string) {
        const endpoints = (Object.keys(CHANNELS) as Endpoint[])
            .filter(name => scopes.includes(`stream:${name}`))
            .map(endpoint => {
                const ticket = randomUUID()
                const expires = Date.now() + TICKET
                this.#tickets.set(ticket, {
                    endpoint,
                    owner,
                    expires,
                    isUsed: false,
                })

                return [
                    endpoint,
                    {
                        url: `${url.replace('http', 'ws')}/stream/${endpoint}`,
                        ticket,
                        expires_at: new Date(expires).toISOString(),
                    },
                ] as const
            })
        const allowed = endpoints.flatMap(([name]) => CHANNELS[name])

        return {
            subprotocol: SUBPROTOCOL,
            endpoints: Object.fromEntries(endpoints),
            accounts: this.#streamed.accounts.filter(isOnNow).map(account => ({
                ...contextOf(account),
                name: account.name,
                channels: channelsOf(account.slug).filter(one =>
                    allowed.includes(one),
                ),
            })),
            limits: { max_connections: MOST_CONNECTIONS, ...LIMITS },
            sharing_key: `mock-${owner}`,
        }
    }

    upgrade(request: IncomingMessage, socket: Duplex, head: Buffer): void {
        const [endpoint = ''] = (request.url ?? '').split('/').slice(-1)
        // A browser can only send it as a protocol, Node sends a header.
        const { authorization, 'sec-websocket-protocol': protocols } =
            request.headers
        const name = /(?:ticket\.|Bearer )([\w-]+)/.exec(
            `${protocols} ${authorization}`,
        )?.[1]
        const ticket = this.#tickets.get(name ?? '')
        if (this.isOff) {
            socket.end(
                'HTTP/1.1 503 Service Unavailable\r\nRetry-After: 5\r\n\r\n',
            )

            return
        }
        if (ticket === undefined || ticket.expires < Date.now()) {
            socket.end('HTTP/1.1 401 Unauthorized\r\n\r\n')

            return
        }
        this.#server.handleUpgrade(request, socket, head, opened => {
            if (ticket.isUsed) {
                opened.close(4408, 'ticket_used')
            } else if (ticket.endpoint !== endpoint) {
                opened.close(4403, 'wrong_endpoint')
            } else {
                ticket.isUsed = true
                this.#opened(ticket, opened)
            }
        })
    }

    // ---------------------------------------------------------------------------------------------------- what it tells

    /** Tells of a change in an account. */
    changed(
        account: StreamedAccount,
        change: Exclude<Change, { type: 'result' }>,
    ): void {
        const stream = change.type === 'order' ? 'orders' : 'positions'
        const seq = this.#seqOf(account.id, stream) + 1
        this.#seqs.set(`${account.id} ${stream}`, seq)
        if (!isOnNow(account)) {
            return
        }
        const event = change.type === 'order' ? change.event : null
        const data =
            change.type === 'order'
                ? { order: change.order, fill: change.fill }
                : {
                      position: {
                          ...signed(change.position),
                          closed: change.closed,
                      },
                  }
        const item = change.type === 'order' ? change.order : change.position
        this.#each(stream, (client, one) => {
            if (
                one.accounts.includes(account.id) &&
                isWanted(one, item) &&
                (event === null ||
                    one.events.length === 0 ||
                    one.events.includes(event))
            ) {
                say(client, {
                    type: change.type,
                    ...eventOf(one.id, stream, contextOf(account), event),
                    seq,
                    data,
                })
            }
        })
    }

    /** Tells of something that is of no single account at a broker. */
    happened(
        type: 'signal' | 'trade' | 'analytics',
        event: string,
        about: Message,
    ): void {
        const channel = type === 'analytics' ? type : `${type}s`
        this.#each(channel, (client, { id }) =>
            say(client, {
                type,
                ...eventOf(id, channel, { account_id: CUSTOMER }, event),
                event_id: randomUUID(),
                data: { [type]: about },
            }),
        )
    }

    /** Tells which accounts are there now and were not before, and the other way around. */
    accessChanged(): void {
        const present = this.#streamed.accounts.filter(isOnNow)
        const added = present.filter(one => !this.#known.includes(one))
        const removed = this.#known.filter(one => !present.includes(one))
        this.#known = present
        if (added.length + removed.length === 0) {
            return
        }
        this.#grants++
        for (const client of this.#clients) {
            say(client, {
                type: 'access.changed',
                subscriptions: [],
                context: null,
                channel: null,
                event: null,
                occurred_at: null,
                data: {
                    access: {
                        added: added.map(streamAccountOf),
                        removed: removed.map(({ id, mode }) => ({
                            connection_account_id: id,
                            mode,
                            reason: 'access_removed',
                        })),
                        grant_version: this.#grants,
                    },
                },
            })
            for (const one of client.subscriptions.values()) {
                this.#snapshot(client, one, 'access_changed', added)
            }
        }
    }

    #each(
        channel: string,
        act: (client: Client, subscription: Subscription) => void,
    ): void {
        for (const client of this.#clients) {
            for (const one of client.subscriptions.values()) {
                if (one.channels.includes(channel)) {
                    act(client, one)
                }
            }
        }
    }

    #seqOf = (account: string, stream: string): number =>
        this.#seqs.get(`${account} ${stream}`) ?? 0

    // -------------------------------------------------------------------------------------------------- what it is asked

    #opened({ endpoint, owner }: Ticket, socket: WebSocket): void {
        const client: Client = {
            endpoint,
            owner,
            socket,
            subscriptions: new Map(),
            count: 0,
        }
        const others = [...this.#clients].filter(
            one => one.endpoint === endpoint && one.owner === owner,
        )
        const [oldest] = others
        if (oldest !== undefined && others.length >= MOST_CONNECTIONS) {
            say(oldest, { type: 'goodbye', reason: 'replaced' })
            oldest.socket.close(4409, 'replaced')
            this.#clients.delete(oldest)
        }
        this.#clients.add(client)
        socket.on('close', () => this.#clients.delete(client))
        socket.on('message', data => this.#received(client, String(data)))
        say(client, {
            type: 'hello',
            protocol: PROTOCOL,
            session_id: randomUUID(),
            expires_at: new Date(Date.now() + SESSION).toISOString(),
            heartbeat_interval_ms: HEARTBEAT,
            limits: LIMITS,
            accounts: this.#streamed.accounts
                .filter(isOnNow)
                .map(streamAccountOf),
            sources: [{ source: 'traderspost', channels: ['bars', 'quotes'] }],
        })
    }

    #received(client: Client, text: string): void {
        let command: Message = {}
        try {
            if (text.length > LIMITS.max_message_bytes) {
                throw new Wrong(
                    'message_too_large',
                    `A message has at most ${LIMITS.max_message_bytes} bytes.`,
                )
            }
            command = commandIn(text)
            this.#asked(client, command)
        } catch (error) {
            if (!(error instanceof Wrong)) {
                throw error
            }
            const { code, field, message } = error
            say(client, {
                type: 'error',
                ...(command.id !== undefined && { id: command.id }),
                code,
                message,
                ...(field !== undefined && { errors: [{ field, message }] }),
            })
            if (code === 'invalid_json') {
                client.socket.close(4400, code)
            }
        }
    }

    #asked(client: Client, command: Message): void {
        const { op, id } = command
        switch (op) {
            case 'ping':
                say(client, { type: 'pong', id })
                break
            case 'visibility':
                break
            case 'subscribe':
                this.#subscribe(client, command)
                break
            case 'modify':
                this.#modify(client, command)
                break
            case 'unsubscribe':
                client.subscriptions.delete(subscriptionIn(client, command).id)
                say(client, {
                    type: 'unsubscribed',
                    id,
                    subscription_id: command.subscription_id,
                })
                break
            case 'resync':
                this.#resync(client, command)
                break
            case 'reauthorize':
                this.#reauthorize(client, command)
                break
            default:
                throw new Wrong(
                    'unknown_op',
                    `There is no command "${String(op)}".`,
                )
        }
    }

    #subscribe(client: Client, command: Message): void {
        const { endpoint, subscriptions } = client
        const list = (name: string) => listIn(command, name)
        const channels = list('channels')
        const other = channels.find(one => !CHANNELS[endpoint].includes(one))
        if (other !== undefined) {
            const isKnown = Object.values(CHANNELS).some(known =>
                known.includes(other),
            )
            throw isKnown
                ? new Wrong(
                      'wrong_endpoint',
                      `The ${endpoint} endpoint does not carry ${other}.`,
                  )
                : wrongField('channels', `There is no channel "${other}".`)
        }
        if (channels.length === 0) {
            throw wrongField('channels', 'Name at least one channel.')
        }
        if (subscriptions.size >= LIMITS.max_subscriptions) {
            throw new Wrong(
                'limit_exceeded',
                `A connection has at most ${LIMITS.max_subscriptions} subscriptions.`,
            )
        }
        const { symbols, rejected } = symbolsIn(list('symbols'), channels)
        if (endpoint === 'market' && symbols.length === 0) {
            throw wrongField('symbols', 'None of the symbols has prices.')
        }
        mustFit(client, symbols)
        const subscription: Subscription = {
            id: `sub_${++client.count}`,
            channels,
            accounts: this.#accountsIn(command),
            sources: list('sources'),
            symbols,
            timeframe: String(command.timeframe ?? '1m'),
            isExtended: command.session === 'extended',
            assetClasses: list('asset_classes'),
            events: list('events'),
        }
        subscriptions.set(subscription.id, subscription)
        const accounts = this.#accountsOf(subscription)
        say(client, {
            type: 'subscribed',
            id: command.id,
            subscription_id: subscription.id,
            channels,
            accounts: accounts.map(one => this.#stateOf(one)),
            sources: subscription.sources.map(source => ({
                source,
                state: 'active',
            })),
            ...(rejected.length > 0 && { rejected_symbols: rejected }),
            ...(command.min_interval_ms !== undefined && {
                min_interval_ms: command.min_interval_ms,
            }),
        })
        for (const account of accounts) {
            const trouble = this.#streamed.troubleOf(account)
            if (trouble !== null) {
                const state =
                    trouble === 'auth_failed' ? 'closed' : 'reconnecting'
                this.#status(client, subscription, state, trouble)
            }
        }
        this.#snapshot(client, subscription, 'subscribe')
        // The first prices come at once.
        this.#market(client, subscription)
    }

    #modify(client: Client, command: Message): void {
        const subscription = subscriptionIn(client, command)
        const { symbols, rejected } = symbolsIn(
            listIn(command, 'add_symbols'),
            subscription.channels,
        )
        mustFit(client, symbols)
        const without = listIn(command, 'remove_symbols')
        subscription.symbols = [
            ...new Set([...subscription.symbols, ...symbols]),
        ].filter(one => !without.includes(one))
        const added = this.#idsIn(command, 'add_accounts')
        const removed = this.#idsIn(command, 'remove_accounts')
        subscription.accounts = [
            ...new Set([...subscription.accounts, ...added]),
        ].filter(one => !removed.includes(one))
        say(client, {
            type: 'modified',
            id: command.id,
            subscription_id: subscription.id,
            accounts: this.#accountsOf(subscription).map(one =>
                this.#stateOf(one),
            ),
            ...(rejected.length > 0 && { rejected_symbols: rejected }),
        })
        this.#snapshot(
            client,
            subscription,
            'subscribe',
            this.#streamed.accounts.filter(({ id }) => added.includes(id)),
        )
    }

    /** Of one subscription, or of all of them when none is named. */
    #resync(client: Client, command: Message): void {
        const { subscription_id: id, connection_account_id: account } = command
        const subscriptions =
            id === undefined
                ? [...client.subscriptions.values()]
                : [subscriptionIn(client, command)]
        for (const one of subscriptions) {
            this.#snapshot(
                client,
                one,
                'client_requested',
                this.#streamed.accounts.filter(
                    other => account === undefined || other.id === account,
                ),
            )
        }
    }

    #reauthorize(client: Client, { id, ticket: name }: Message): void {
        const ticket = this.#tickets.get(String(name))
        if (
            ticket === undefined ||
            ticket.isUsed ||
            ticket.expires < Date.now() ||
            ticket.endpoint !== client.endpoint
        ) {
            throw new Wrong('invalid_ticket', 'The ticket is not valid.')
        }
        ticket.isUsed = true
        say(client, {
            type: 'reauthorized',
            id,
            expires_at: new Date(Date.now() + SESSION).toISOString(),
        })
    }

    /** The accounts that a subscription names. Without them it is for all, unless it names a source of prices. */
    #accountsIn(command: Message): string[] {
        const { accounts, sources } = command
        if (accounts === undefined || accounts === 'all') {
            return sources === undefined
                ? this.#streamed.accounts.map(({ id }) => id)
                : []
        }

        return this.#idsIn(command, 'accounts')
    }

    #idsIn(command: Message, name: string): string[] {
        const ids = listIn(command, name).map(one =>
            typeof one === 'string'
                ? one
                : String(Object(one).connection_account_id),
        )
        const unknown = ids.find(
            id => !this.#streamed.accounts.some(one => one.id === id),
        )
        if (unknown !== undefined) {
            throw new Wrong('not_found', `There is no account "${unknown}".`)
        }

        return ids
    }

    #accountsOf({ accounts }: Subscription): StreamedAccount[] {
        return this.#streamed.accounts.filter(
            one => accounts.includes(one.id) && isOnNow(one),
        )
    }

    #stateOf(account: StreamedAccount) {
        const reason = this.#streamed.troubleOf(account)

        return {
            ...contextOf(account),
            ...(reason === null
                ? { state: 'active' }
                : { state: 'unavailable', reason }),
        }
    }

    // ------------------------------------------------------------------------------------------------------- what it sends

    #status(
        client: Client,
        subscription: Subscription,
        state: string,
        reason: string | null = null,
    ): void {
        const { id, channels } = subscription
        const since = new Date().toISOString()
        for (const account of this.#accountsOf(subscription)) {
            for (const channel of channels) {
                say(client, {
                    type: 'status',
                    ...eventOf(id, channel, contextOf(account)),
                    data: { status: { state, reason, since } },
                })
            }
        }
    }

    /** All orders and positions of the accounts of a subscription. */
    #snapshot(
        client: Client,
        subscription: Subscription,
        reason: string,
        among = this.#streamed.accounts,
    ): void {
        const { id, channels } = subscription
        for (const account of this.#accountsOf(subscription)) {
            for (const stream of ['orders', 'positions'] as const) {
                if (
                    among.includes(account) &&
                    channels.includes(stream) &&
                    this.#streamed.troubleOf(account) === null
                ) {
                    const items: { symbol: string; asset_class: string }[] =
                        account.broker[stream]()
                    say(client, {
                        type: 'snapshot',
                        ...eventOf(id, stream, contextOf(account)),
                        reason,
                        seq: this.#seqOf(account.id, stream),
                        as_of: new Date().toISOString(),
                        part: 1,
                        parts: 1,
                        data: {
                            [stream]: items.filter(one =>
                                isWanted(subscription, one),
                            ),
                        },
                    })
                }
            }
        }
    }

    #tick(): void {
        const since = this.#lastTick
        this.#lastTick = now()
        this.#streamed.tick()
        for (const client of this.#clients) {
            for (const subscription of client.subscriptions.values()) {
                this.#market(client, subscription, since)
            }
        }
    }

    #market(client: Client, subscription: Subscription, since = now()): void {
        const { id, channels, sources, symbols } = subscription
        const [account] = this.#accountsOf(subscription)
        if (
            account !== undefined &&
            this.#streamed.troubleOf(account) !== null
        ) {
            return
        }
        const context =
            account === undefined ? { source: sources[0] } : contextOf(account)
        for (const symbol of symbols) {
            const listing = listingOf(symbol)
            if (listing === undefined) {
                continue
            }
            if (channels.includes('quotes')) {
                say(client, {
                    type: 'quote',
                    ...eventOf(id, 'quotes', context),
                    data: { quote: quoteOf(symbol) },
                })
            }
            if (channels.includes('bars')) {
                for (const bar of barsSince(listing, subscription, since)) {
                    say(client, {
                        type: 'bar',
                        ...eventOf(id, 'bars', context),
                        data: { bar: { symbol, ...bar } },
                    })
                }
            }
        }
    }
}

/** The bars that closed, and the one that is still open. */
function barsSince(
    listing: Listing,
    { timeframe, isExtended }: Subscription,
    since: number,
) {
    const session = sessionOf(listing, isExtended)
    const open = barNow(listing, timeframe, isExtended)

    return [
        ...barsClosedSince(listing, timeframe, since, isExtended).map(bar => ({
            timeframe,
            session,
            closed: true,
            ...bar,
        })),
        ...(open === null
            ? []
            : [{ timeframe, session, closed: false, ...open }]),
    ]
}

const streamAccountOf = (account: StreamedAccount) => ({
    ...contextOf(account),
    channels: channelsOf(account.slug),
})

/** Whether an order or a position is one that a subscription asks for. */
const isWanted = (
    { symbols, assetClasses }: Subscription,
    {
        symbol,
        asset_class: assetClass,
    }: { symbol: string; asset_class: string },
): boolean =>
    (symbols.length === 0 || symbols.includes(symbol)) &&
    (assetClasses.length === 0 || assetClasses.includes(assetClass))

function commandIn(text: string): Message {
    try {
        return Object(JSON.parse(text)) as Message
    } catch {
        throw new Wrong('invalid_json', 'The message is not JSON.')
    }
}

function listIn(command: Message, name: string): string[] {
    const list = command[name] ?? []
    if (!Array.isArray(list)) {
        throw wrongField(name, 'It must be a list.')
    }

    return list
}

function subscriptionIn(client: Client, command: Message): Subscription {
    const id = String(command.subscription_id)
    const subscription = client.subscriptions.get(id)
    if (subscription === undefined) {
        throw new Wrong('not_found', `There is no subscription "${id}".`)
    }

    return subscription
}

/** The symbols that there are, and why the others are not taken. */
function symbolsIn(asked: string[], channels: string[]) {
    const rejected = asked.flatMap(symbol => {
        const listing = listingOf(symbol)

        return listing === undefined
            ? [{ symbol, code: 'invalid_symbol' }]
            : channels.includes('bars') && isOption(listing)
              ? [{ symbol, code: 'no_bars' }]
              : []
    })

    return {
        symbols: asked.filter(
            one => !rejected.some(({ symbol }) => symbol === one),
        ),
        rejected,
    }
}

/** That one connection does not get too many symbols. */
function mustFit({ subscriptions }: Client, symbols: string[]): void {
    const all = new Set([
        ...[...subscriptions.values()].flatMap(one => one.symbols),
        ...symbols,
    ])
    if (all.size > LIMITS.max_symbols) {
        throw new Wrong(
            'limit_exceeded',
            `A connection has at most ${LIMITS.max_symbols} symbols.`,
        )
    }
}

/** What every message about something that happened has. */
const eventOf = (
    subscription: string,
    channel: string,
    context: Message,
    event: string | null = null,
) => ({
    subscriptions: [subscription],
    context,
    channel,
    event,
    occurred_at: new Date().toISOString(),
})

function say({ socket }: Client, message: Message): void {
    socket.send(JSON.stringify({ ts: new Date().toISOString(), ...message }))
}
