// The orders and positions of the account that is shown: read once over REST, and changed by the stream from then on.
import type {
    Order,
    OrderModified,
    Position,
    PositionChange,
    TradersPostClient,
} from '@traderspost/sdk'
import { type Account, type Instrument, idOf } from './accounts.ts'
import { Balance } from './balance.ts'
import type { Link, LiveSource } from './live.ts'
import {
    isWorking,
    keyOfPosition,
    orderTime,
    sized,
    withLegs,
} from './orders.ts'
import { profitAt } from './profit.ts'
import { followQuotes, type Quoting } from './quotes.ts'
import { Store } from './store.ts'

/** A broker sends the fills of one order close together: they are looked up at once. */
const LOOKUP_MS = 400

/** What is known of a position: the stream says less of one than a read. */
export type HeldPosition = Pick<
    Position,
    'symbol' | 'assetClass' | 'side' | 'quantity' | 'averageEntryPrice'
> &
    Partial<Position>

const isSameSize = (one: HeldPosition, other: HeldPosition) =>
    one.quantity === other.quantity && one.side === other.side
const known = (position: HeldPosition): Partial<Position> =>
    Object.fromEntries(
        Object.entries(position).filter(([, value]) => value !== null),
    )

/** How long a broker takes to tell what became of the exits of a position that closed. */
const EXITS_MS = 3_000

/** Over with nothing filled, and no other order in its place. */
const isGone = (order: Order): boolean =>
    !isWorking(order) &&
    order.status !== 'replaced' &&
    order.replacedBy === null &&
    !(Number(order.filledQuantity) > 0)

export class AccountBook extends Store {
    account!: Account
    /** What is charted, or null: its older orders are read too, for their fills. */
    ticker: Instrument | null = null
    orders = new Map<string, Order>()
    positions = new Map<string, HeldPosition>()
    prices = new Map<string, number>()
    /** Of the read. */
    read: 'loading' | 'ready' | 'failed' = 'loading'
    error: unknown = null
    /** How changes arrive. `unsupported` is a broker that does not tell of them. */
    link: Link | 'unsupported' = 'connecting'
    balance: Balance
    /** The plan allows no more live prices: those of this account stand still. */
    arePricesRefused = false
    /** The live price of something it holds is some minutes late, as what TradersPost sends of stocks can be. */
    arePricesDelayed = false
    #client: TradersPostClient
    #stream: LiveSource
    #hasHistory: boolean
    #stop = () => {}
    #stopQuotes: () => void
    /** Whether the stream was away since the last read. */
    #hasGap = false
    #asked = 0
    #lookup: ReturnType<typeof setTimeout> | undefined
    #leftover: ReturnType<typeof setTimeout> | undefined
    /** What the stream changed while a read was on its way, which is newer than what the read brings. */
    #touched = new Set<string>()

    /**
     * `quotes` is where its prices come from, when that is not the stream itself. Without `history` it does not read the orders that are over,
     * for an app that shows only what is open.
     */
    constructor(
        client: TradersPostClient,
        stream: LiveSource,
        quotes: Quoting = stream,
        { history = true }: { history?: boolean } = {},
    ) {
        super()
        this.#client = client
        this.#stream = stream
        this.#hasHistory = history
        this.balance = new Balance(client, this, () => this.changed())
        this.#stopQuotes = followQuotes(quotes, this)
    }

    /** Stops following the account, for good. */
    close(): void {
        this.#asked++
        clearTimeout(this.#lookup)
        clearTimeout(this.#leftover)
        this.#stop()
        this.#stopQuotes()
        this.balance.stop()
    }

    #listen(): void {
        this.#stop()
        this.#stop = () => {}
        const { id } = this.account
        if (id === undefined || !this.#stream.trading.has(id)) {
            this.link = 'unsupported'

            return
        }
        this.#stop = this.#stream.trades(id, {
            link: link => {
                this.link = link
                this.#hasGap ||= link === 'lost' || link === 'elsewhere'
                this.changed()
                if (this.#hasGap && link === 'live') {
                    this.#hasGap = false
                    this.load()
                }
            },
            orders: all => this.keepOrders(all),
            positions: all =>
                this.balance.keep(() => this.keepPositions(all), true),
            order: order => {
                const before = this.orders.get(order.id ?? '')
                this.keepOrders([order])
                this.balance.loadSoon(
                    Number(order.filledQuantity) !==
                        Number(before?.filledQuantity ?? 0),
                )
            },
            position: change => {
                this.balance.keep(() => this.changePosition(change), true)
                this.balance.loadSoon()
            },
            missed: () => this.load(),
        })
    }

    /** Keeps the book of this account from now on. `ticker` is what is charted, when something is. */
    follow(account: Account, ticker: Instrument | null = null): void {
        const isSameAccount = this.account === account
        const isSameTicker =
            this.ticker?.symbol === ticker?.symbol &&
            this.ticker?.assetClass === ticker?.assetClass
        this.account = account
        this.ticker = ticker
        if (!isSameAccount) {
            this.#asked++
            clearTimeout(this.#lookup)
            clearTimeout(this.#leftover)
            this.orders.clear()
            this.positions.clear()
            this.prices.clear()
            this.balance.clear()
            this.link = 'connecting'
            this.#hasGap = false
            this.#listen()
            this.load()
        } else if (!isSameTicker) {
            this.loadSymbol()
            this.changed()
        }
    }

    get hasAccount(): boolean {
        return this.account?.id !== undefined
    }

    /** The position an order gets out of: one that is held, or that of the entry it waits for. Null when it is no exit. */
    exitedBy(order: Order): HeldPosition | null {
        if (order.notional !== null) {
            return null
        }
        const side = order.side === 'buy' ? 'short' : 'long'
        const quantity = String(
            Number(order.quantity) - Number(order.filledQuantity),
        )
        const held = this.positions.get(keyOfPosition(order))
        // An order for more than is held turns the position around.
        if (held?.side === side && Number(quantity) <= Number(held.quantity)) {
            return { ...held, quantity }
        }
        const entry = this.orders.get(order.parentOrderId ?? '')

        return entry === undefined || entry.side === order.side
            ? null
            : {
                  symbol: order.symbol,
                  assetClass: order.assetClass,
                  side,
                  quantity,
                  averageEntryPrice:
                      entry.averageFillPrice ??
                      entry.limitPrice ??
                      entry.stopPrice,
                  pointValue: null,
              }
    }

    /** The working orders that get out of a position that is held. */
    exitsOf(position: HeldPosition): Order[] {
        const key = keyOfPosition(position)

        return this.working.filter(
            order =>
                keyOfPosition(order) === key &&
                order.side === (position.side === 'long' ? 'sell' : 'buy') &&
                !this.isForAnother(order),
        )
    }

    /** An exit that waits for an entry of its own to fill. */
    isForAnother(order: Order): boolean {
        const entry = this.orders.get(order.parentOrderId ?? '')

        return entry !== undefined && isWorking(entry)
    }

    get working(): Order[] {
        return this.newestFirst(isWorking)
    }

    get past(): Order[] {
        return this.newestFirst(order => !isWorking(order))
    }

    newestFirst(wanted: (order: Order) => boolean): Order[] {
        return [...this.orders.values()]
            .filter(order => order.status !== 'draft' && wanted(order))
            .sort((a, b) => orderTime(b) - orderTime(a))
    }

    /** The orders in the charted symbol, which can be older than the newest ones of the account. */
    async #ordersInSymbol(id: string): Promise<Order[]> {
        if (this.ticker === null || this.ticker.assetClass === 'index') {
            return []
        }
        const { symbol, assetClass } = this.ticker
        const { data } = await this.#client.orders.list({
            id,
            status: 'all',
            symbols: symbol,
            assetClasses: assetClass,
            limit: 100,
        })

        return data
    }

    async load(): Promise<void> {
        const { id } = this.account
        if (id === undefined) {
            this.read = 'ready'
            this.changed()

            return
        }
        const mine = ++this.#asked
        this.read = this.orders.size + this.positions.size ? 'ready' : 'loading'
        this.#touched.clear()
        this.changed()
        const reading = this.#readTrades(id, mine)
        this.balance.load(reading)
        await reading
    }

    async #readTrades(id: string, mine: number): Promise<void> {
        try {
            const [positions, open, all, charted] = await Promise.all([
                this.#client.positions.list({ id, limit: 100 }),
                this.#client.orders.list({ id, status: 'open', limit: 100 }),
                // Not `closed`: some brokers then leave out what is older than a day.
                this.#hasHistory
                    ? this.#client.orders.list({
                          id,
                          status: 'all',
                          limit: 100,
                      })
                    : { data: [] },
                this.#ordersInSymbol(id),
            ])
            if (mine !== this.#asked) {
                return
            }
            // The stream says less of a position than the read does.
            for (const position of positions.data.map(sized)) {
                const key = keyOfPosition(position)
                const now = this.positions.get(key)
                if (
                    now !== undefined &&
                    this.#touched.has(key) &&
                    isSameSize(now, position)
                ) {
                    this.positions.set(key, { ...position, ...known(now) })
                }
            }
            this.balance.keep(() =>
                this.replace(
                    this.positions,
                    positions.data.map(p => [
                        keyOfPosition(p),
                        sized(p) as HeldPosition,
                    ]),
                ),
            )
            this.replace(
                this.orders,
                [...all.data, ...charted, ...open.data]
                    .flatMap(withLegs)
                    .flatMap(order =>
                        order.id === null
                            ? []
                            : [[order.id, this.#newer(order.id, order)]],
                    ),
            )
            this.read = 'ready'
            this.error = null
        } catch (error) {
            if (mine !== this.#asked) {
                return
            }
            // What was read before may no longer be so.
            this.orders.clear()
            this.positions.clear()
            this.read = 'failed'
            this.error = error
            this.balance.fail()
        }
        this.changed()
    }

    /** An order that is over stays so: a read can be older than what the stream told. */
    #newer(id: string, read: Order): Order {
        const known = this.orders.get(id)

        return known !== undefined && !isWorking(known) && isWorking(read)
            ? known
            : read
    }

    replace<T>(kept: Map<string, T>, entries: [string, T][]): void {
        const read = new Map(entries)
        for (const key of kept.keys()) {
            if (!read.has(key) && !this.#touched.has(key)) {
                kept.delete(key)
            }
        }
        for (const [key, value] of read) {
            if (!this.#touched.has(key)) {
                kept.set(key, value)
            }
        }
    }

    /** The older orders in the charted symbol, for its fills. */
    async loadSymbol(): Promise<void> {
        const { account } = this
        if (account.id === undefined) {
            return
        }
        try {
            const orders = await this.#ordersInSymbol(account.id)
            if (account === this.account) {
                for (const order of orders.flatMap(withLegs)) {
                    if (order.id !== null && !this.orders.has(order.id)) {
                        this.orders.set(order.id, order)
                    }
                }
                this.changed()
            }
        } catch (error) {
            console.error(error)
        }
    }

    keepOrders(rows: Order[]): void {
        for (const order of rows.flatMap(withLegs)) {
            if (order.id !== null) {
                this.orders.set(order.id, order)
                this.#touched.add(order.id)
                if (isGone(order)) {
                    this.#dropExits(order.id)
                }
            }
        }
        this.changed()
    }

    /** The exits of an entry that never filled are gone with it. Not every broker tells of each. */
    #dropExits(entry: string): void {
        for (const [id, order] of this.orders) {
            if (order.parentOrderId === entry && isWorking(order)) {
                this.orders.delete(id)
            }
        }
    }

    /** Not every broker tells that an exit that waited was changed or is over. Reads once when one seems to outlive its position. */
    #lookForExits(): void {
        clearTimeout(this.#leftover)
        this.#leftover = setTimeout(() => {
            const isLeft = this.working.some(
                order =>
                    order.parentOrderId !== null &&
                    !this.isForAnother(order) &&
                    !this.positions.has(keyOfPosition(order)),
            )
            if (isLeft) {
                this.load()
            }
        }, EXITS_MS)
    }

    /** An order as it was sent, unless the stream already told more of it. */
    sent(order: Order): void {
        for (const one of withLegs(order)) {
            if (one.id !== null && !this.orders.has(one.id)) {
                this.orders.set(one.id, one)
            }
        }
        this.changed()
    }

    /** An order after a change that was sent. `before` is the order it was asked for. */
    modified(
        before: Order,
        { previousOrderId: previous, orderId: id, order }: OrderModified,
    ): void {
        const now = this.orders.get(previous)
        if (id !== previous) {
            // The broker works a new order in its place.
            if (now === before) {
                this.orders.delete(previous)
            }
            this.sent({
                ...before,
                ...order,
                id,
                legs: [],
                // The answer can leave out what it belongs to, which stays the same.
                parentOrderId: before.parentOrderId,
                orderClass: before.orderClass,
            })
        } else if (now === before) {
            // Not when the stream already told more of it.
            this.orders.set(id, {
                ...before,
                quantity: order.quantity,
                limitPrice: order.limitPrice,
                stopPrice: order.stopPrice,
                trailPrice: order.trailPrice,
                trailPercent: order.trailPercent,
                timeInForce: order.timeInForce,
            })
            this.changed()
        }
    }

    keepPositions(rows: Position[]): void {
        const read = new Map(rows.map(p => [keyOfPosition(p), sized(p)]))
        for (const key of this.positions.keys()) {
            if (!read.has(key)) {
                this.positions.delete(key)
                this.#touched.add(key)
                this.#lookForExits()
            }
        }
        for (const [key, position] of read) {
            const before = this.positions.get(key)
            this.positions.set(
                key,
                // The stream leaves out what a broker prices with a quote.
                before !== undefined && isSameSize(before, position)
                    ? { ...before, ...known(position) }
                    : position,
            )
            // One the stream says less of is left to the read.
            if (position.averageEntryPrice !== null) {
                this.#touched.add(key)
            }
        }
        this.changed()
    }

    changePosition(change: PositionChange): void {
        const key = keyOfPosition(change)
        this.#touched.add(key)
        if (change.closed) {
            this.positions.delete(key)
            this.#lookForExits()
            this.changed()

            return
        }
        const before = this.positions.get(key)
        const position: HeldPosition = {
            ...before,
            ...(sized(change) as unknown as HeldPosition),
            averageEntryPrice:
                change.averageEntryPrice ?? before?.averageEntryPrice ?? null,
            unrealizedPl: null,
        }
        this.positions.set(key, position)
        this.changed()
        if (
            (change.averageEntryPrice ?? null) === null ||
            (before?.pointValue ?? null) === null
        ) {
            this.lookUpPositions()
        }
    }

    /** The stream told that a position changed and not all of it: read once what it is now. */
    lookUpPositions(): void {
        clearTimeout(this.#lookup)
        const { account } = this
        this.#lookup = setTimeout(async () => {
            const told = new Map(this.positions)
            try {
                const { data } = await this.#client.positions.list({
                    id: idOf(account),
                    limit: 100,
                })
                if (account !== this.account) {
                    return
                }
                for (const position of data.map(sized)) {
                    const key = keyOfPosition(position)
                    // Not one that changed again meanwhile.
                    if (
                        told.has(key) &&
                        told.get(key) === this.positions.get(key)
                    ) {
                        this.positions.set(key, position)
                    }
                }
                this.changed()
            } catch (error) {
                console.error(error)
            }
        }, LOOKUP_MS)
    }

    priced(symbol: string, price: number): void {
        if (this.prices.get(symbol) !== price) {
            this.prices.set(symbol, price)
            this.changed()
        }
    }

    priceOf(position: HeldPosition): number | null {
        return (
            this.prices.get(position.symbol) ??
            (position.currentPrice == null
                ? null
                : Number(position.currentPrice))
        )
    }

    /** The open profit at the live price, or what the broker said when that cannot be worked out here. */
    profitOf(position: HeldPosition): number | null {
        return (
            profitAt(position, this.prices.get(position.symbol)) ??
            (position.unrealizedPl == null
                ? null
                : Number(position.unrealizedPl))
        )
    }

    /** The open profit of all positions together, or null when that of one is not known. */
    get openProfit(): number | null {
        let sum = 0
        for (const position of this.positions.values()) {
            const profit = this.profitOf(position)
            if (profit === null) {
                return null
            }
            sum += profit
        }

        return sum
    }
}
