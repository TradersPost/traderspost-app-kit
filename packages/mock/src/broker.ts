// An invented broker with one account: it takes orders, fills them at the invented prices and tells of every change. No order leaves this file.
import { randomUUID } from 'node:crypto'
import type { MockBrokerInfo } from './brokers.ts'
import { lastOpen, nextClose, nextOpen } from './hours.ts'
import {
    isHalted,
    isTrading,
    type Listing,
    listingOf,
    now,
    optionOf,
    priceAt,
} from './market.ts'

export interface MockOrder {
    id: string | null
    symbol: string
    asset_class: string
    side: 'buy' | 'sell'
    type: string
    status: string
    quantity: string
    filled_quantity: string
    limit_price: string | null
    stop_price: string | null
    trail_type: 'amount' | 'percent' | null
    trail_price: string | null
    trail_percent: string | null
    time_in_force: string
    extended_hours: boolean
    average_fill_price: string | null
    created_at: string
    submitted_at: string
    filled_at: string | null
    canceled_at: string | null
    parent_order_id: string | null
    legs: MockOrder[]
    [field: string]: unknown
}

export interface MockPosition {
    symbol: string
    asset_class: string
    side: 'long' | 'short'
    quantity: string
    average_entry_price: string
}

/** As the API gives a position: the size of a short is a negative number. */
export const signed = <T extends MockPosition>(position: T): T =>
    position.side === 'short'
        ? { ...position, quantity: `-${position.quantity}` }
        : position

/** What of an order was filled at one moment. */
export interface Fill {
    execution_id: string
    quantity: string
    price: string
}

export type Change =
    | { type: 'order'; order: MockOrder; event: string; fill: Fill | null }
    | { type: 'position'; position: MockPosition; closed: boolean }
    | { type: 'result'; result: RoundTrip }

/** What was bought and sold again, or the other way around. */
export interface RoundTrip {
    symbol: string
    side: 'buy' | 'sell'
    quantity: number
    entryPrice: number
    exitPrice: number
    entryAt: number
    exitAt: number
    entryOrderId: string | null
    exitOrderId: string | null
    fees: number
}

/** How the broker handles orders. It can change while the mock runs. */
export interface Rules {
    /** Orders wait until the market opens. Otherwise they fill at any time. */
    keepsHours?: boolean
    /** `parts` fills an order bit by bit, `never` leaves it working, and `refused` takes none. At once when it is left out. */
    fills?: 'parts' | 'never' | 'refused'
}

/** A request the broker does not take. `isByBroker` is when it would have been right at another moment or in another account. */
export class Refused extends Error {
    readonly field: string
    readonly isByBroker: boolean

    constructor(field: string, message: string, isByBroker = false) {
        super(message)
        this.field = field
        this.isByBroker = isByBroker
    }
}

type Input = Record<string, unknown>

/** What a broker can leave out of a position. */
const NOT_SAID = {
    market_value: null,
    cost_basis: null,
    lastday_price: null,
    unrealized_intraday_pl: null,
    asset_id: null,
    ticker_id: null,
}

/** What an option is of, and nothing for anything else. */
function contractOf(symbol: string) {
    const option = optionOf(symbol)

    return {
        underlying_symbol: option?.root ?? null,
        strike_price: option?.strike ?? null,
        option_type: option?.type ?? null,
        expiration_date: option?.expiration ?? null,
    }
}

const START_CASH = 100_000
const DAY_MS = 86_400_000
const HOUR_MS = 3_600_000

/** What an account has when the mock starts. */
export interface Start {
    cash?: number
    /** A negative quantity is a short position. Without an entry price it was opened at the price of `daysAgo`, or of now. */
    positions?: {
        symbol: string
        quantity: number
        averageEntryPrice?: number
        daysAgo?: number
    }[]
    /** What the broker calls the account. In a `cash` account nothing is sold short, and nothing is bought without the cash for it. */
    type?: 'margin' | 'cash' | 'evaluation'
    /** The orders that are there already, the newest last. */
    orders?: StartOrder[]
    /** How much it lost since the day started. */
    lossToday?: number
}

/** An order from before the mock started. It changes no position. */
export interface StartOrder {
    symbol: string
    side: 'buy' | 'sell'
    quantity: number
    /** A market order when it is left out. */
    type?: 'market' | 'limit' | 'stop' | 'stop_limit' | 'trailing_stop'
    /** How far its price is from the price now: 0.02 is two percent above. */
    away?: number
    /** What became of it. Without this it still works. */
    status?:
        | 'filled'
        | 'partially_filled'
        | 'canceled'
        | 'expired'
        | 'rejected'
        | 'replaced'
    hoursAgo?: number
    /** How far its exits are from the price now: a bracket with both, and with `isOco` two exits of which one cancels the other. */
    takeProfit?: number
    stopLoss?: number
    isOco?: boolean
    timeInForce?: string
    /** Why it was rejected. */
    reason?: string
}

const text = (value: unknown): string | null =>
    value === undefined || value === null || value === '' ? null : String(value)
/** Without the noise a sum of fractions gets. */
const exact = (value: number): number => Number(value.toFixed(8))
const OPEN = ['new', 'held', 'accepted', 'partially_filled']
/** Those of them that can be filled. An exit is held until its entry is in. */
const WORKING = ['new', 'accepted', 'partially_filled']
export const isOpen = ({ status }: MockOrder): boolean => OPEN.includes(status)
/** An order that fills in parts is done after this many. */
const PARTS = 3

/** In the trade of an order `now` is a quantity. */
const clock = now

/** The fields of an order that a request to change it is about. */
function changesOf({ trail_amount: trail, mode: _, ...rest }: Input): Input {
    return {
        ...Object.fromEntries(
            Object.entries(rest).filter(([, value]) => value !== undefined),
        ),
        ...(trail !== undefined && { trail_price: text(trail) }),
    }
}

/** How many it is for, when it says an amount of money too. */
function sizeOf({ quantity, notional }: Input, { symbol }: Listing): string {
    if (text(notional) !== null && text(quantity) === null) {
        return String(exact(Number(notional) / priceAt(symbol)))
    }
    if (!(Number(quantity) > 0)) {
        throw new Refused('quantity', 'The quantity must be above 0.')
    }

    return String(quantity)
}

/** A broker takes no price between two steps of the symbol. */
function checkSteps(listing: Listing | undefined, input: Input): void {
    const step = Number(listing?.minMove ?? 0)
    for (const field of ['limit_price', 'stop_price']) {
        const steps = Number(input[field] ?? 0) / step
        if (step > 0 && Math.abs(steps - Math.round(steps)) > 1e-6) {
            throw new Refused(field, `The price must be in steps of ${step}.`)
        }
    }
}

export class MockBroker {
    #orders = new Map<string, MockOrder>()
    #positions = new Map<string, MockPosition>()
    #cash: number
    /** The equity it started the day with. */
    #before: number
    /** The best price a trailing stop has seen. */
    #best = new Map<string, number>()
    /** When each position was opened, and by which order. */
    #opened = new Map<string, { at: number; orderId: string | null }>()
    #onChange: (change: Change) => void
    #info: MockBrokerInfo | undefined
    #rules: Rules
    #type: Start['type']

    constructor(
        onChange: (change: Change) => void,
        {
            cash = START_CASH,
            positions = [],
            orders = [],
            type,
            lossToday = 0,
        }: Start = {},
        { info, rules = {} }: { info?: MockBrokerInfo; rules?: Rules } = {},
    ) {
        this.#onChange = onChange
        this.#cash = cash
        this.#info = info
        this.#rules = rules
        this.#type = type
        for (const {
            symbol,
            quantity,
            averageEntryPrice,
            daysAgo = 0,
        } of positions) {
            const listing = listingOf(symbol)
            if (listing === undefined) {
                throw new Error(`The mock has no symbol ${symbol}.`)
            }
            this.#positions.set(symbol, {
                symbol,
                asset_class: listing.assetClass,
                side: quantity < 0 ? 'short' : 'long',
                quantity: String(Math.abs(quantity)),
                average_entry_price: String(
                    averageEntryPrice ??
                        priceAt(symbol, now() - daysAgo * DAY_MS),
                ),
            })
            this.#opened.set(symbol, {
                at: now() - daysAgo * DAY_MS,
                orderId: null,
            })
        }
        this.#before = exact(cash + this.#cost() + lossToday)
        for (const order of orders) {
            this.#seed(order)
        }
    }

    /** Fills what the price has reached, and ends what was only for the day. */
    tick(): void {
        for (const order of [...this.#orders.values()]) {
            if (!WORKING.includes(order.status)) {
                continue
            }
            if (this.#isOver(order)) {
                this.#end(order, 'expired')
            } else if (order.status === 'accepted' && this.#canTrade(order)) {
                order.status = 'new'
                this.#tell(order, 'updated')
            }
            if (isOpen(order) && this.#isReached(order)) {
                this.#fill(order)
            }
        }
    }

    /** What the account starts over with. */
    reset(
        cash: number,
        { positions, orders }: { positions: boolean; orders: boolean },
    ): void {
        if (positions) {
            for (const position of [...this.#positions.values()]) {
                this.#positions.delete(position.symbol)
                this.#onChange({ type: 'position', position, closed: true })
            }
        }
        if (orders) {
            this.#orders.clear()
        }
        this.#cash = cash
        this.#before = exact(cash + this.#cost())
    }

    // ------------------------------------------------------------------------------------------------------ what is there

    /** The orders with their exits in them, the newest first. */
    orders({
        isOnlyOpen = false,
        symbols = [],
    }: {
        isOnlyOpen?: boolean
        symbols?: string[]
    } = {}): MockOrder[] {
        return [...this.#orders.values()]
            .filter(
                order =>
                    order.parent_order_id === null &&
                    (symbols.length === 0 || symbols.includes(order.symbol)) &&
                    (!isOnlyOpen || [order, ...order.legs].some(isOpen)),
            )
            .reverse()
    }

    order(id: string): MockOrder | undefined {
        return this.#orders.get(id)
    }

    positions() {
        return [...this.#positions.values()].map(position =>
            this.#priced(position),
        )
    }

    position(symbol: string) {
        const found = this.#positions.get(symbol)

        return found === undefined ? undefined : this.#priced(found)
    }

    /** The positions as what was bought or sold first, and would be closed now. */
    trips(): RoundTrip[] {
        return [...this.#positions.values()].map(
            ({ symbol, side, quantity, average_entry_price: price }) => {
                const { at = now(), orderId = null } =
                    this.#opened.get(symbol) ?? {}

                return {
                    symbol,
                    side: side === 'long' ? 'buy' : 'sell',
                    quantity: Number(quantity),
                    entryPrice: Number(price),
                    exitPrice: priceAt(symbol),
                    entryAt: at,
                    exitAt: now(),
                    entryOrderId: orderId,
                    exitOrderId: null,
                    fees: 0,
                }
            },
        )
    }

    account() {
        const open = this.positions().reduce(
            (sum, { unrealized_pl: profit }) => sum + Number(profit),
            0,
        )
        const equity = exact(this.#cash + this.#cost() + open).toFixed(2)
        const coins = this.positions().filter(
            ({ asset_class: assetClass }) => assetClass === 'crypto',
        )

        return {
            type: this.#type ?? 'margin',
            currency: 'USD',
            cash: this.#cash.toFixed(2),
            equity,
            previous_equity: this.#before.toFixed(2),
            unrealized_pl: open.toFixed(2),
            buying_power: {
                stock: Math.max(0, this.#cash).toFixed(2),
                options: Math.max(0, this.#cash).toFixed(2),
                day_trading: '0',
            },
            balances: coins.map(
                ({ symbol, quantity, current_price: price }) => ({
                    currency: symbol.split('-')[0] ?? symbol,
                    quantity,
                    value: (Number(quantity) * Number(price)).toFixed(2),
                }),
            ),
            opened_at: null,
        }
    }

    /** Whether an order would open a position or add to one. */
    isEntry({ symbol, side, quantity }: MockOrder): boolean {
        const held = this.#heldIn(symbol)
        const traded = Number(quantity) * (side === 'sell' ? -1 : 1)

        return held === 0 || held > 0 === traded > 0
            ? true
            : Math.abs(traded) > Math.abs(held)
    }

    // ------------------------------------------------------------------------------------------------------- what is asked

    /** The order as it would be sent, with its exits. Nothing is kept of it. */
    draft(input: Input): MockOrder {
        const listing = listingOf(String(input.symbol))
        if (listing === undefined) {
            throw new Refused('symbol', 'This broker does not have the symbol.')
        }
        const quantity = sizeOf(input, listing)
        const type = String(input.order_type)
        const limit = text(input.limit_price)
        const stop = text(input.stop_price)
        if (type.includes('limit') && !(Number(limit) > 0)) {
            throw new Refused('limit_price', 'The limit price must be above 0.')
        }
        if (['stop', 'stop_limit'].includes(type) && !(Number(stop) > 0)) {
            throw new Refused('stop_price', 'The stop price must be above 0.')
        }
        if (
            type === 'trailing_stop' &&
            !(Number(input.trail_amount ?? input.trail_percent) > 0)
        ) {
            throw new Refused('trail_percent', 'The trail must be above 0.')
        }
        checkSteps(listing, input)
        const side = input.side === 'sell' ? 'sell' : 'buy'
        const symbol = String(input.symbol)
        const held = this.#heldIn(symbol)
        const at = new Date(now()).toISOString()
        const order: MockOrder = {
            id: null,
            symbol,
            asset_class: listing.assetClass,
            side,
            type,
            status: 'draft',
            quantity,
            filled_quantity: '0',
            notional: text(input.notional),
            limit_price: limit,
            stop_price: stop,
            trail_type: (text(input.trail_type) as 'amount' | null) ?? null,
            trail_price: text(input.trail_amount),
            trail_percent: text(input.trail_percent),
            time_in_force:
                text(input.time_in_force) ?? this.#info?.durations[0] ?? 'day',
            extended_hours: input.extended_hours === true,
            average_fill_price: null,
            reject_reason: null,
            created_at: at,
            submitted_at: at,
            filled_at: null,
            canceled_at: null,
            expired_at: null,
            failed_at: null,
            replaced_at: null,
            instruction:
                side === 'buy'
                    ? held < 0
                        ? 'buy_to_close'
                        : 'buy_to_open'
                    : held > 0
                      ? 'sell_to_close'
                      : 'sell_to_open',
            order_class: 'simple',
            estimated_quantity: text(input.notional) === null ? null : quantity,
            good_until_date: null,
            client_order_id: null,
            ...contractOf(symbol),
            fees: null,
            fee_currency: null,
            parent_order_id: null,
            replaces: null,
            replaced_by: null,
            legs: [],
        }
        order.legs = this.#exitsOf(order, input)
        order.order_class = ['simple', 'oto', 'bracket'][order.legs.length]

        return order
    }

    send(input: Input): MockOrder {
        const order = this.draft(input)
        const isRefusing = this.#rules.fills === 'refused'
        if (isRefusing && order.type === 'market') {
            throw new Refused(
                'quantity',
                'The broker did not accept the order: not enough buying power.',
                true,
            )
        }
        this.#checkCash(order)
        this.#keep(order, this.#canTrade(order) ? 'new' : 'accepted', null)
        for (const leg of order.legs) {
            this.#keep(leg, 'held', order.id)
        }
        this.#tell(order, 'created')
        if (isRefusing) {
            order.reject_reason = 'The price is too far from the market.'
            this.#end(order, 'rejected')
        } else if (this.#isReached(order)) {
            this.#fill(order)
        } else if (['ioc', 'fok'].includes(order.time_in_force)) {
            this.#end(order, 'canceled')
        }

        return order
    }

    /** Changes an order, or makes another one of it at a broker that does it so. */
    modify(order: MockOrder, input: Input): MockOrder {
        checkSteps(listingOf(order.symbol), input)
        if (this.#info?.isReplacing !== true) {
            Object.assign(order, changesOf(input))
            this.#tell(order, 'replaced')

            return order
        }
        const next: MockOrder = {
            ...order,
            ...changesOf(input),
            replaces: order.id,
        }
        this.#keep(next, order.status, order.parent_order_id)
        for (const leg of next.legs) {
            leg.parent_order_id = next.id
        }
        order.legs = []
        order.replaced_by = next.id
        this.#end(order, 'replaced')
        this.#tell(next, 'created')

        return next
    }

    /** What an order would be after a change that is only looked at. */
    static changed(order: MockOrder, input: Input): MockOrder {
        checkSteps(listingOf(order.symbol), input)

        return { ...order, ...changesOf(input) }
    }

    cancel(order: MockOrder): void {
        this.#end(order, 'canceled')
    }

    close(symbol: string): MockOrder {
        const position = this.#positions.get(symbol)
        if (position === undefined) {
            throw new Refused('symbol', 'There is no open position in it.')
        }

        return this.send({
            symbol,
            side: position.side === 'long' ? 'sell' : 'buy',
            order_type: 'market',
            quantity: position.quantity,
        })
    }

    // -------------------------------------------------------------------------------------------------------------- inside

    /** Ends what is still open of an order and its exits. */
    #end(
        order: MockOrder,
        status: 'canceled' | 'expired' | 'rejected' | 'replaced',
    ): void {
        const field = status === 'rejected' ? 'failed_at' : `${status}_at`
        for (const one of [order, ...order.legs].filter(isOpen)) {
            one.status =
                one === order || status === 'expired' ? status : 'canceled'
            one[one.status === status ? field : 'canceled_at'] = new Date(
                now(),
            ).toISOString()
            this.#tell(one, one.status)
        }
    }

    #heldIn(symbol: string): number {
        const { quantity = 0, side } = this.#positions.get(symbol) ?? {}

        return Number(quantity) * (side === 'short' ? -1 : 1)
    }

    /** In an account without credit. */
    #checkCash(order: MockOrder): void {
        if (this.#type !== 'cash') {
            return
        }
        const isSell = order.side === 'sell'
        if (isSell && Number(order.quantity) > this.#heldIn(order.symbol)) {
            throw new Refused(
                'quantity',
                'A cash account only sells what it holds.',
                true,
            )
        }
        const price = Number(order.limit_price ?? priceAt(order.symbol))
        const worth = Number(listingOf(order.symbol)?.pointValue ?? 1)
        const cost = price * worth * Number(order.quantity)
        if (!isSell && cost > this.#cash) {
            throw new Refused(
                'quantity',
                `The broker did not accept the order: it costs ${cost.toFixed(2)}, and the account has ${this.#cash.toFixed(2)}.`,
                true,
            )
        }
    }

    /** Whether an order in it can be filled now. */
    #canTrade({ symbol, extended_hours: isExtended }: MockOrder): boolean {
        const listing = listingOf(symbol)

        return (
            listing !== undefined &&
            !isHalted(symbol) &&
            (this.#rules.keepsHours !== true ||
                isTrading(listing, now(), isExtended))
        )
    }

    /** Whether the day is over that an order was for. */
    #isOver({ time_in_force: time, created_at, asset_class }: MockOrder) {
        const from = Date.parse(created_at)
        // One that is sent while the market is closed is for the next day.
        const isOpenThen = lastOpen(asset_class, from) === from
        const start = isOpenThen ? from : nextOpen(asset_class, from)

        return (
            this.#rules.keepsHours === true &&
            time === 'day' &&
            now() >= nextClose(asset_class, start)
        )
    }

    /** Puts an order there that is older than the mock. */
    #seed(start: StartOrder): void {
        const { symbol, type = 'market', hoursAgo = 0, status } = start
        const listing = listingOf(symbol)
        if (listing === undefined) {
            throw new Error(`The mock has no symbol ${symbol}.`)
        }
        const at = now() - hoursAgo * HOUR_MS
        const price = priceAt(symbol, status === undefined ? now() : at)
        const step = Number(listing.minMove)
        const near = (away = 0) =>
            String(exact(Math.round((price * (1 + away)) / step) * step))
        const order = this.draft({
            symbol,
            side: start.side,
            order_type: type,
            quantity: start.quantity,
            time_in_force: start.timeInForce ?? 'gtc',
            ...(type.includes('limit') && { limit_price: near(start.away) }),
            ...(['stop', 'stop_limit'].includes(type) && {
                stop_price: near(start.away),
            }),
            ...(type === 'trailing_stop' && {
                trail_type: 'percent',
                trail_percent: String(100 * Math.abs(start.away ?? 0.05)),
            }),
            ...(start.takeProfit !== undefined && {
                take_profit: { limit_price: near(start.takeProfit) },
            }),
            ...(start.stopLoss !== undefined && {
                stop_loss: { stop_price: near(start.stopLoss) },
            }),
        })
        const time = new Date(at).toISOString()
        const later = new Date(Math.min(now(), at + 4_000)).toISOString()
        const filled =
            status === 'filled'
                ? start.quantity
                : status === 'partially_filled'
                  ? Math.max(1, Math.floor(start.quantity / PARTS))
                  : undefined
        if (start.isOco) {
            order.order_class = 'oco'
            for (const leg of order.legs) {
                leg.side = order.side
            }
        }
        this.#keep(order, status ?? 'new', null)
        for (const leg of order.legs) {
            const isActive = start.isOco === true || status === 'filled'
            this.#keep(leg, isActive ? 'new' : 'held', order.id)
            leg.created_at = time
            leg.submitted_at = time
        }
        Object.assign(order, {
            created_at: time,
            submitted_at: time,
            ...(filled !== undefined && {
                filled_quantity: String(filled),
                average_fill_price: order.limit_price ?? String(price),
            }),
            ...(status === 'filled' && { filled_at: later }),
            ...(status === 'canceled' && { canceled_at: later }),
            ...(status === 'expired' && { expired_at: later }),
            ...(status === 'replaced' && { replaced_at: later }),
            ...(status === 'rejected' && {
                failed_at: later,
                reject_reason: start.reason ?? 'The broker gave no reason.',
            }),
        })
        if (!isOpen(order) && status !== 'filled') {
            for (const leg of order.legs) {
                leg.status = 'canceled'
                leg.canceled_at = later
            }
        }
    }

    #keep(order: MockOrder, status: string, parent: string | null): void {
        order.id = randomUUID()
        order.status = status
        order.parent_order_id = parent
        this.#orders.set(order.id, order)
    }

    #exitsOf(order: MockOrder, input: Input): MockOrder[] {
        const profit = input.take_profit as Input | undefined
        const loss = input.stop_loss as Input | undefined
        const exit = (type: string, { type: _, ...prices }: Input) => ({
            ...this.draft({
                symbol: order.symbol,
                side: order.side === 'buy' ? 'sell' : 'buy',
                order_type: type,
                quantity: order.quantity,
                time_in_force: order.time_in_force,
                ...prices,
            }),
            instruction:
                order.side === 'buy' ? 'sell_to_close' : 'buy_to_close',
        })

        return [
            ...(profit ? [exit('limit', profit)] : []),
            ...(loss ? [exit(text(loss.type) ?? 'stop', loss)] : []),
        ]
    }

    #isReached(order: MockOrder): boolean {
        if (this.#rules.fills === 'never' || !this.#canTrade(order)) {
            return false
        }
        const price = priceAt(order.symbol)
        const isBuy = order.side === 'buy'
        const isUnder = (limit: string | null) =>
            isBuy ? price <= Number(limit) : price >= Number(limit)
        const isPast = (stop: number) => (isBuy ? price >= stop : price <= stop)
        switch (order.type) {
            case 'market':
                return true
            case 'limit':
                return isUnder(order.limit_price)
            case 'stop':
                return isPast(Number(order.stop_price))
            case 'stop_limit':
                return (
                    isPast(Number(order.stop_price)) &&
                    isUnder(order.limit_price)
                )
            default:
                return isPast(this.#trailed(order, price))
        }
    }

    /** Where a trailing stop is by now. */
    #trailed(order: MockOrder, price: number): number {
        const isBuy = order.side === 'buy'
        const id = order.id ?? ''
        const best = (isBuy ? Math.min : Math.max)(
            this.#best.get(id) ?? price,
            price,
        )
        this.#best.set(id, best)
        const distance =
            order.trail_type === 'percent'
                ? (best * Number(order.trail_percent)) / 100
                : Number(order.trail_price)

        return isBuy ? best + distance : best - distance
    }

    #fill(order: MockOrder): void {
        const price = priceAt(order.symbol)
        const size = Number(order.quantity)
        const before = Number(order.filled_quantity)
        const quantity = this.#partOf(order, exact(size - before))
        const filled = exact(before + quantity)
        const fee = this.#feeOf(quantity * price, quantity)
        order.average_fill_price = String(
            exact(
                (before * Number(order.average_fill_price ?? 0) +
                    quantity * price) /
                    filled,
            ),
        )
        order.filled_quantity = String(filled)
        if (fee > 0) {
            order.fees = (Number(order.fees ?? 0) + fee).toFixed(2)
            order.fee_currency = 'USD'
        }
        const fill = {
            execution_id: randomUUID(),
            quantity: String(quantity),
            price: String(price),
        }
        if (filled < size) {
            order.status = 'partially_filled'
            this.#tell(order, 'partially_filled', fill)
            this.#trade(order, { price, quantity, fee })

            return
        }
        order.status = 'filled'
        order.filled_at = new Date(now()).toISOString()
        this.#tell(order, 'filled', fill)
        this.#trade(order, { price, quantity, fee })
        // The exits of an entry start to work, and one that fills ends the other.
        for (const leg of order.legs) {
            leg.status = 'new'
            this.#tell(leg, 'created')
        }
        const entry = this.#orders.get(order.parent_order_id ?? '')
        const others = entry === undefined ? [] : [entry, ...entry.legs]
        for (const other of others.filter(isOpen)) {
            this.cancel(other)
        }
    }

    /** How much of an order fills now. */
    #partOf({ quantity, asset_class }: MockOrder, left: number): number {
        if (this.#rules.fills !== 'parts') {
            return left
        }
        const part = Number(quantity) / PARTS
        const some =
            asset_class === 'crypto'
                ? exact(part)
                : Math.max(1, Math.floor(part))

        // What is left after the last whole part goes with it.
        return left < 2 * some ? left : some
    }

    #feeOf(amount: number, quantity: number): number {
        const fee = this.#info?.fee
        if (fee === undefined) {
            return 0
        }

        return 'share' in fee ? amount * fee.share : quantity * fee.perContract
    }

    #trade(
        order: MockOrder,
        {
            price,
            quantity,
            fee,
        }: { price: number; quantity: number; fee: number },
    ): void {
        const { symbol } = order
        const before = this.#positions.get(symbol)
        const worth = Number(listingOf(symbol)?.pointValue ?? 1)
        const held =
            Number(before?.quantity ?? 0) * (before?.side === 'short' ? -1 : 1)
        const average = Number(before?.average_entry_price ?? 0)
        const traded = quantity * (order.side === 'sell' ? -1 : 1)
        const now = exact(held + traded)
        const isAdding = held === 0 || held > 0 === traded > 0
        const entry = isAdding
            ? (held * average + traded * price) / now
            : held > 0 === now > 0
              ? average
              : price
        // A future is held on margin: only what it made or lost changes the cash.
        const booked =
            order.asset_class === 'futures' ? now * entry - held * average : 0
        this.#cash = exact(this.#cash + (booked - traded * price) * worth - fee)
        const trip = isAdding
            ? null
            : this.#tripOf(order, {
                  quantity: Math.min(Math.abs(traded), Math.abs(held)),
                  entryPrice: average,
                  exitPrice: price,
                  fees: fee,
              })
        if (held === 0 || held > 0 !== now > 0) {
            this.#opened.set(symbol, { at: clock(), orderId: order.id })
        }
        const position: MockPosition = {
            symbol,
            asset_class: order.asset_class,
            side: now < 0 ? 'short' : 'long',
            quantity: String(Math.abs(now)),
            average_entry_price: String(exact(entry)),
        }
        if (now === 0) {
            this.#positions.delete(symbol)
        } else {
            this.#positions.set(symbol, position)
        }
        this.#onChange({ type: 'position', position, closed: now === 0 })
        if (trip !== null) {
            this.#onChange({ type: 'result', result: trip })
        }
    }

    #tripOf(
        { symbol, side, id }: MockOrder,
        numbers: Pick<
            RoundTrip,
            'quantity' | 'entryPrice' | 'exitPrice' | 'fees'
        >,
    ): RoundTrip {
        const { at = clock(), orderId = null } = this.#opened.get(symbol) ?? {}

        return {
            symbol,
            side: side === 'sell' ? 'buy' : 'sell',
            entryAt: at,
            exitAt: clock(),
            entryOrderId: orderId,
            exitOrderId: id,
            ...numbers,
        }
    }

    /** What the open positions were paid with. */
    #cost(): number {
        const paid = [...this.#positions.values()].filter(
            ({ asset_class: assetClass }) => assetClass !== 'futures',
        )

        return paid.reduce(
            (sum, { symbol, side, quantity, average_entry_price: price }) =>
                sum +
                Number(quantity) *
                    Number(price) *
                    Number(listingOf(symbol)?.pointValue ?? 1) *
                    (side === 'short' ? -1 : 1),
            0,
        )
    }

    #priced(position: MockPosition) {
        const price = priceAt(position.symbol)
        const { pointValue = '1', minMove = '0.01' } =
            listingOf(position.symbol) ?? {}
        const profit =
            (price - Number(position.average_entry_price)) *
            Number(position.quantity) *
            Number(pointValue) *
            (position.side === 'short' ? -1 : 1)

        const worth = price * Number(position.quantity) * Number(pointValue)
        const isShort = position.side === 'short'
        const yesterday = priceAt(position.symbol, now() - DAY_MS)

        return {
            ...signed(position),
            ...contractOf(position.symbol),
            current_price: String(price),
            unrealized_pl: profit.toFixed(2),
            value_currency: 'USD',
            point_value: pointValue,
            min_move: minMove,
            ...NOT_SAID,
            ...(this.#info?.saysWorth && {
                market_value: (isShort ? -worth : worth).toFixed(2),
                cost_basis: ((isShort ? -worth : worth) - profit).toFixed(2),
                lastday_price: String(yesterday),
                unrealized_intraday_pl: (
                    (price - yesterday) *
                    Number(position.quantity) *
                    Number(pointValue) *
                    (isShort ? -1 : 1)
                ).toFixed(2),
            }),
        }
    }

    #tell(order: MockOrder, event: string, fill: Fill | null = null): void {
        this.#onChange({ type: 'order', order, event, fill })
    }
}
