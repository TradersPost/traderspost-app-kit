// The live stream of the SDK, shared by everything on the page: bars and quotes, and the orders and positions of the account that is shown.
// The SDK connects, connects again after a drop and subscribes again by itself. What is added here is who gets which message.
import {
    type AppEventsSubscriptionRequest,
    AuthenticationError,
    appEvents,
    type BarSessionChoice,
    type BarTimeframe,
    type Order,
    type Position,
    type PositionChange,
    type Quote,
    type SnapshotMessage,
    type Stream,
    type StreamBar,
    type StreamEvent,
    StreamReplacedError,
    type StreamSubscription,
    StreamSubscriptionRefusedError,
    type SubscriptionRequest,
    type TradersPostClient,
} from '@traderspost/sdk'
import type { Feed } from './accounts.ts'

/** How a subscription stands. `elsewhere`: another tab took the stream over, as a plan allows only so many at a time. */
export type Link = 'connecting' | 'live' | 'lost' | 'elsewhere' | 'refused'
type Channel = 'bars' | 'quotes' | 'orders'

const START_AGAIN_MS = 5_000

/** What a book or a chart needs of a stream. An app whose chart is in a web view gives it one that passes on what its own stream says. */
export type LiveSource = Pick<
    LiveStream,
    'charting' | 'trading' | 'bars' | 'quotes' | 'quotesOf' | 'trades'
>

interface Wanted {
    request: SubscriptionRequest | AppEventsSubscriptionRequest
    /** The account the messages are of, or undefined for TradersPost's own data. */
    account: string | undefined
    endpoint: 'market' | 'trading' | 'events'
    link: Link
    /** The subscription it is in. One for orders is shared by the accounts that were asked for together. */
    handle: StreamSubscription | null
    /** Whether TradersPost took it. What feeds it can still be down. */
    isTaken: boolean
    /** Whether it was refused together with others, and is asked for by itself now. */
    isAlone: boolean
    onLink: (link: Link) => void
    /** Takes a message that is for the account, and not only for others. */
    take: (event: StreamEvent) => void
}

export class LiveStream {
    /** The accounts whose broker streams each kind of data. */
    charting = new Set<string>()
    trading = new Set<string>()
    #quoting = new Set<string>()
    #stream: Stream | null = null
    #wanted = new Set<Wanted>()
    #isElsewhere = false
    #isWaiting = false
    #client: TradersPostClient

    constructor(client: TradersPostClient) {
        this.#client = client
    }

    /** Asks once what each account streams, to subscribe to nothing that is not there. */
    async open(): Promise<void> {
        const { accounts } = await this.#client.streaming.open()
        const with_ = (channel: Channel) =>
            new Set(
                accounts
                    .filter(({ channels }) => channels.includes(channel))
                    .map(({ connectionAccountId }) => connectionAccountId),
            )
        this.charting = with_('bars')
        this.trading = with_('orders')
        this.#quoting = with_('quotes')
    }

    /** Takes the stream back from where it went. A page does so by itself when the person returns to it; an app on a phone calls it when it is opened again. */
    takeBack(): void {
        if (this.#isElsewhere) {
            this.#isElsewhere = false
            this.#start()
        }
    }

    /** The live bars of a symbol. Gives how to stop. */
    bars(
        feed: Feed,
        {
            symbol,
            timeframe,
            session,
        }: {
            symbol: string
            timeframe: BarTimeframe
            session: BarSessionChoice
        },
        onBar: (bar: StreamBar) => void,
        onLink: (link: Link) => void,
    ): () => void {
        return this.#want({
            endpoint: 'market',
            account: feed.account,
            request: {
                channels: ['bars'],
                ...(feed.account === undefined
                    ? { sources: [feed.name] }
                    : { accounts: [feed.account] }),
                symbols: [symbol],
                timeframe,
                session,
            },
            onLink,
            take: event => {
                if (event.type !== 'bar') {
                    return
                }
                const { bar } = event.data
                if (
                    bar.symbol === symbol &&
                    bar.timeframe === timeframe &&
                    ['continuous', session].includes(bar.session)
                ) {
                    onBar(bar)
                }
            },
        })
    }

    /** The account whose broker streams the quotes for it, or undefined when they come from TradersPost, as for Tradovate. */
    quotesOf(account: string | undefined): string | undefined {
        return account !== undefined && this.#quoting.has(account)
            ? account
            : undefined
    }

    /**
     * The live quotes for an account: of its broker, or of TradersPost when the broker streams none, as Tradovate does not. The last quote of
     * each symbol comes first, so there is nothing to read before. `onRefused` is called when the plan allows no more. Gives how to stop.
     */
    quotes(
        account: string | undefined,
        symbols: string[],
        onQuote: (quote: Quote) => void,
        onRefused?: () => void,
    ): () => void {
        if (symbols.length === 0) {
            return () => {}
        }
        const broker = this.quotesOf(account)

        return this.#want({
            endpoint: 'market',
            account: broker,
            request: {
                channels: ['quotes'],
                ...(broker === undefined
                    ? { sources: ['traderspost'] }
                    : { accounts: [broker] }),
                symbols,
                minIntervalMs: 500,
            },
            onLink: link => {
                if (link === 'refused') {
                    onRefused?.()
                }
            },
            take: event => {
                if (
                    event.type === 'quote' &&
                    symbols.includes(event.data.quote.symbol)
                ) {
                    onQuote(event.data.quote)
                }
            },
        })
    }

    /** The orders and positions of an account: a snapshot of each, and then every change. Gives how to stop. */
    trades(
        account: string,
        on: {
            orders: (all: Order[]) => void
            positions: (all: Position[]) => void
            order: (order: Order) => void
            position: (change: PositionChange) => void
            /** Something changed that was not told: read it again. */
            missed: () => void
            link: (link: Link) => void
        },
    ): () => void {
        const seqs = new Map<string, number>()
        let parts: (Order | Position)[] = []
        const snapshot = (event: SnapshotMessage) => {
            const { orders = [], positions = [] } = event.data
            parts = [
                ...(event.part === 1 ? [] : parts),
                ...orders,
                ...positions,
            ]
            if (event.part !== event.parts) {
                return
            }
            seqs.set(event.channel, event.seq)
            if (event.channel === 'orders') {
                on.orders(parts as Order[])
            } else {
                on.positions(parts as Position[])
            }
            if (event.reason === 'upstream_reconnected') {
                on.missed()
            }
        }
        /** A number that was skipped is a change that was missed. */
        const inOrder = (channel: string, seq = 0) => {
            const last = seqs.get(channel)
            seqs.set(channel, seq)
            if (last !== undefined && seq > last + 1) {
                this.#stream?.resync(wanted.handle ?? undefined, account)
                on.missed()
            }
        }
        const wanted: Omit<Wanted, 'isTaken' | 'link' | 'isAlone'> = {
            endpoint: 'trading',
            account,
            request: { channels: ['orders', 'positions'], accounts: [account] },
            handle: null,
            onLink: link => {
                if (link !== 'live') {
                    // It starts over with a snapshot.
                    seqs.clear()
                }
                on.link(link)
            },
            take: event => {
                if (event.type === 'snapshot') {
                    snapshot(event)
                } else if (event.type === 'order') {
                    inOrder('orders', event.seq)
                    on.order(event.data.order)
                } else if (event.type === 'position') {
                    inOrder('positions', event.seq)
                    on.position(event.data.position)
                }
            },
        }

        return this.#want(wanted)
    }

    /** Is told each time the results of Analytics changed, so that they can be read again. `onLink` says whether it hears of them. The sign-in needs the scope `stream:events`. Gives how to stop. */
    analytics(onChange: () => void, onLink?: (link: Link) => void): () => void {
        let wasLost = false

        return this.#want({
            endpoint: 'events',
            account: undefined,
            request: appEvents(['analytics']),
            onLink: link => {
                onLink?.(link)
                // What happened meanwhile is not told again.
                if (link === 'live') {
                    if (wasLost) {
                        onChange()
                    }
                    wasLost = false
                } else if (link !== 'connecting') {
                    wasLost = true
                }
            },
            take: onChange,
        })
    }

    #want(
        asked: Omit<Wanted, 'isTaken' | 'link' | 'handle' | 'isAlone'>,
    ): () => void {
        const wanted: Wanted = Object.assign(asked, {
            link: 'connecting' as Link,
            handle: null,
            isTaken: false,
            isAlone: false,
        })
        this.#wanted.add(wanted)
        wanted.onLink(this.#isElsewhere ? 'elsewhere' : 'connecting')
        this.#subscribeSoon()

        return () => {
            this.#wanted.delete(wanted)
            this.#leave(wanted)
        }
    }

    /** Once for all that is asked for together. */
    #subscribeSoon(): void {
        if (this.#isWaiting) {
            return
        }
        this.#isWaiting = true
        queueMicrotask(() => {
            this.#isWaiting = false
            if (this.#stream !== null) {
                this.#subscribe(this.#stream)
            } else if (!this.#isElsewhere) {
                this.#start()
            }
        })
    }

    /** Subscribes to what is wanted and has no subscription yet. A plan allows only so many, so the accounts share one for their orders. */
    #subscribe(stream: Stream): void {
        const wanted = [...this.#wanted].filter(({ handle }) => handle === null)
        const together = wanted.filter(
            ({ endpoint, isAlone }) => endpoint === 'trading' && !isAlone,
        )
        const [first] = together
        if (first !== undefined) {
            const handle = stream.subscribe({
                ...first.request,
                accounts: [
                    ...new Set(together.flatMap(({ account = [] }) => account)),
                ],
            })
            for (const one of together) {
                one.handle = handle
            }
        }
        for (const one of wanted) {
            one.handle ??= stream.subscribe(one.request)
        }
    }

    /** Ends the subscription with the last one in it. */
    #leave(wanted: Wanted): void {
        const { handle } = wanted
        wanted.handle = null
        if (![...this.#wanted].some(one => one.handle === handle)) {
            handle?.unsubscribe()
        }
    }

    #start(): void {
        if (this.#stream !== null || this.#wanted.size === 0) {
            return
        }
        const stream = this.#client.stream()
        this.#stream = stream
        for (const wanted of this.#wanted) {
            wanted.handle = null
        }
        this.#subscribe(stream)
        stream.on('*', event => this.#received(event))
        stream.start().then(
            // Nothing was subscribed anymore. Something can be since.
            () => this.#ended(),
            (error: unknown) => this.#ended(error),
        )
    }

    #ended(error?: unknown): void {
        this.#stream = null
        if (error === undefined) {
            this.#start()
        } else if (error instanceof StreamReplacedError) {
            // This tab takes it back when the person returns to it, or the two would fight.
            this.#isElsewhere = true
            this.#tellAll('elsewhere')
            // Not in Node, which has no window to return to.
            globalThis.addEventListener?.('focus', () => this.takeBack(), {
                once: true,
            })
        } else if (error instanceof StreamSubscriptionRefusedError) {
            const refused = [...this.#wanted].find(
                ({ handle }) => handle?.id === error.subscriptionId,
            )
            if (refused !== undefined) {
                this.#refuse(refused, error.message)
            }
            this.#start()
        } else {
            this.#tellAll('lost')
            // Without a sign-in there is nothing to try again.
            if (!(error instanceof AuthenticationError)) {
                console.error(error)
                setTimeout(() => this.#start(), START_AGAIN_MS)
            }
        }
    }

    #refuse(refused: Wanted, why: string): void {
        const { handle } = refused
        const all = [...this.#wanted].filter(one => one.handle === handle)
        for (const one of all) {
            one.handle = null
        }
        if (all.length > 1) {
            // One of them is the reason. By itself each of the others is taken.
            for (const one of all) {
                one.isAlone = true
            }
            this.#subscribeSoon()

            return
        }
        console.error(why)
        this.#wanted.delete(refused)
        this.#tell(refused, 'refused')
    }

    #tell(wanted: Wanted, link: Link): void {
        if (link !== 'connecting') {
            wanted.isTaken = link === 'live'
        }
        if (wanted.link !== link) {
            wanted.link = link
            wanted.onLink(link)
        }
    }

    #tellAll(link: Link, endpoint?: string): void {
        for (const wanted of this.#wanted) {
            if (endpoint === undefined || wanted.endpoint === endpoint) {
                this.#tell(wanted, link)
            }
        }
    }

    #received(event: StreamEvent): void {
        const all = [...this.#wanted].filter(
            ({ endpoint }) => endpoint === event.endpoint,
        )
        switch (event.type) {
            case 'stream.reconnecting':
                this.#tellAll('lost', event.endpoint)
                break
            case 'subscribed':
                // It does not say which subscription it is of, but whose accounts are in it.
                for (const wanted of all) {
                    const states = statesIn(event.accounts)
                    if (
                        wanted.account === undefined ||
                        states.get(wanted.account) === 'active'
                    ) {
                        this.#tell(wanted, 'live')
                    }
                }
                break
            case 'status': {
                // How the stream of the broker or of TradersPost itself stands, which can take a moment to open.
                const { state } = event.data.status
                for (const wanted of all) {
                    if (
                        wanted.account === event.context.connectionAccountId &&
                        wanted.request.channels.some(
                            channel => channel === event.channel,
                        )
                    ) {
                        this.#tell(
                            wanted,
                            state === 'open'
                                ? 'live'
                                : state === 'closed' &&
                                    wanted.endpoint === 'trading'
                                  ? 'refused'
                                  : 'connecting',
                        )
                    }
                }
                break
            }
            case 'error': {
                // Nor does this say it: subscriptions are answered in turn, so it is the first one without an answer.
                const refused = all.find(
                    ({ isTaken, handle }) => handle !== null && !isTaken,
                )
                if (refused === undefined) {
                    console.error(event.message)
                } else {
                    // Not again after the next drop.
                    refused.handle?.unsubscribe()
                    this.#refuse(refused, event.message ?? event.code)
                }
                break
            }
            case 'bar':
            case 'quote':
                for (const wanted of all) {
                    if (wanted.account === event.context.connectionAccountId) {
                        this.#tell(wanted, 'live')
                        wanted.take(event)
                    }
                }
                break
            case 'app.event':
                for (const wanted of all) {
                    wanted.take(event)
                }
                break
            case 'snapshot':
            case 'order':
            case 'position':
                for (const wanted of all) {
                    if (wanted.account === event.context.connectionAccountId) {
                        wanted.take(event)
                    }
                }
                break
        }
    }
}

/** The state of each account in the answer to a subscription, which the SDK hands on as it came. */
function statesIn(accounts: unknown[] = []): Map<string, string> {
    return new Map(
        (accounts as Record<string, string>[]).map(account => [
            account.connectionAccountId ?? account.connection_account_id ?? '',
            account.state ?? '',
        ]),
    )
}
