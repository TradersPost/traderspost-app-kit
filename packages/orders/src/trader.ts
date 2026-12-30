// Everything that changes something at the broker. Each call has a preview in the SDK: it is asked first, shown, and sent when confirmed.

import {
    type AccountBook,
    accepted,
    exitKind,
    type HeldPosition,
    keyOfPosition,
    NotSentError,
    type OrderChange,
    workingIn,
} from '@traderspost/accounts'
import type {
    CreateOrderInput,
    Order,
    TradersPostClient,
} from '@traderspost/sdk'
import { type Asked, Confirmation } from './confirmation.ts'
import { floorText } from './rules.ts'
import { until } from './until.ts'
import type {
    Found,
    Named,
    Sent,
    ShownOrder,
    ShownPosition,
    What,
} from './what.ts'

const found = (what: What, parts: Partial<Found> = {}): Found => ({
    what,
    order: null,
    estimated: null,
    warnings: [],
    blocked: [],
    ...parts,
})
const sent = (parts: Partial<Sent> = {}): Sent => ({
    order: null,
    count: 1,
    warnings: [],
    failed: [],
    unknown: [],
    notTried: [],
    isStopped: false,
    ...parts,
})

const CANCELED_MS = 5_000

/** The kinds that are one new order. */
type NewOrder = Extract<What, { body: CreateOrderInput }>

/** Trades in the account of a book. Nothing is sent before `confirmation.send()`. */
export class Trader {
    /** What was asked, for the app to show and the person to confirm. */
    readonly confirmation: Confirmation
    #client: TradersPostClient
    #book: AccountBook

    constructor(
        client: TradersPostClient,
        book: AccountBook,
        { onSent }: { onSent?: (what: What, sent: Sent) => void } = {},
    ) {
        this.#client = client
        this.#book = book
        this.confirmation = new Confirmation(book, onSent)
    }

    /** For the account that is shown now, whatever is shown by the time of the answer. The SDK never sends it twice by itself, and gives it an idempotency key. */
    #ask({
        what,
        preview,
        send,
        onSent,
        onEnd,
    }: {
        what: What
        preview: (id: string) => Promise<Found>
        send: (id: string, asked: Asked) => Promise<Sent>
        onSent?: ((sent: Sent) => void) | undefined
        onEnd?: (() => void) | undefined
    }): void {
        const { account } = this.#book
        const { id } = account
        if (id === undefined) {
            onEnd?.()

            return
        }
        this.confirmation.ask(account, {
            what,
            preview: () => preview(id),
            send: asked => send(id, asked),
            onSent,
            onEnd,
        })
    }

    /** Shows a new order before the stream tells of it. */
    #keep(id: string, order: Order): void {
        if (id === this.#book.account.id) {
            this.#book.sent(order)
        }
    }

    /** `worth` is what the order makes at a price, for its exits to say so. `onSent` is called when the broker took it. */
    order(
        body: CreateOrderInput,
        {
            worth,
            onSent,
        }: {
            worth?: (price: number) => number | null
            onSent?: () => void
        } = {},
    ): void {
        this.#new({ kind: 'order', body, worth }, onSent)
    }

    /** `check` says whether it is still what was asked for, right before it is sent. */
    #new(what: NewOrder, onSent?: () => void, check = () => {}): void {
        const { body } = what
        this.#ask({
            what,
            preview: async id => {
                const { order, estimated, warnings, blockedBy } =
                    await this.#client.orders.previewCreate({ id, body })

                return found(what, {
                    order,
                    estimated:
                        estimated === null
                            ? null
                            : {
                                  price: estimated.price ?? null,
                                  notional: estimated.notional ?? null,
                              },
                    warnings,
                    blocked: blockedBy,
                })
            },
            send: async id => {
                check()
                const { order, warnings } = accepted(
                    await this.#client.orders.create({ id, body }),
                )
                this.#keep(id, order)

                return sent({ order, warnings })
            },
            onSent,
        })
    }

    /** Closes a part of a position with a market order. */
    reduce(position: HeldPosition, quantity: string): void {
        const left = floorText(Number(position.quantity) - Number(quantity), 9)
        this.#against({
            kind: 'reduce',
            body: this.#marketOrder(position, quantity),
            position,
            left,
            exits: this.#book
                .exitsOf(position)
                .filter(order => Number(order.quantity) > Number(left)),
        })
    }

    /** Closes a position and opens the same the other way, with one market order. */
    reverse(position: HeldPosition): void {
        this.#against({
            kind: 'reverse',
            body: this.#marketOrder(
                position,
                floorText(2 * Number(position.quantity), 9),
            ),
            position,
            exits: this.#book.exitsOf(position),
        })
    }

    #marketOrder(
        { symbol, assetClass, side }: HeldPosition,
        quantity: string,
    ): CreateOrderInput {
        return {
            symbol,
            assetClass,
            side: side === 'long' ? 'sell' : 'buy',
            orderType: 'market',
            quantity,
        }
    }

    /** An order against a position. It is not sent when the position changed meanwhile: it could then open a new one. */
    #against(what: Extract<What, { kind: 'reduce' | 'reverse' }>): void {
        const { account } = this.#book
        const { position } = what
        this.#new(what, undefined, () => {
            const now = this.#book.positions.get(keyOfPosition(position))
            if (
                account !== this.#book.account ||
                now?.side !== position.side ||
                Number(now.quantity) !== Number(position.quantity)
            ) {
                throw new NotSentError(
                    'Your position changed in the meantime. Nothing was sent.',
                )
            }
        })
    }

    /** `onEnd` is called when it is over, also when the person said no, as for a line that was dragged. */
    modify(order: Order, change: OrderChange, onEnd?: () => void): void {
        const orderId = order.id ?? ''
        const what: What = { kind: 'change', change, ...this.#shown(order) }
        const { account } = this.#book
        this.#ask({
            what,
            preview: async id => {
                const { warnings } = await this.#client.orders.previewModify({
                    id,
                    orderId,
                    body: change,
                })

                return found(what, { warnings })
            },
            send: async id => {
                const result = accepted(
                    await this.#client.orders.modify({
                        id,
                        orderId,
                        body: change,
                    }),
                )
                if (account === this.#book.account) {
                    this.#book.modified(order, result)
                }

                return sent({ order: result.order, warnings: result.warnings })
            },
            onEnd,
        })
    }

    cancel(order: Order): void {
        const orderId = order.id ?? ''
        const what: What = { kind: 'cancel', ...this.#shown(order) }
        this.#ask({
            what,
            preview: async id => {
                await this.#client.orders.previewCancel({ id, orderId })

                return found(what)
            },
            send: async id => {
                await this.#client.orders.cancel({ id, orderId })

                return sent()
            },
        })
    }

    /** Which exit an order is, or null when it is none. */
    exitOf(order: Order): ShownOrder['exit'] {
        return exitKind(order, this.#book.exitedBy(order))
    }

    #shown(order: Order): ShownOrder {
        return { order, exit: this.exitOf(order) }
    }

    cancelAll(): void {
        // The answer names the order the broker is asked to cancel, which takes its exits with it.
        const working = new Map<string | null, Order[]>()
        const named = (id: string): Named => ({
            name: id,
            orders: working.get(id) ?? [],
        })
        const about = (orders: Order[]): What => ({
            kind: 'cancelAll',
            orders: orders.map(order => this.#shown(order)),
        })
        this.#ask({
            what: about(this.#book.working),
            preview: async id => {
                const { wouldCancel } =
                    await this.#client.orders.previewCancelAll({ id })
                for (const order of wouldCancel) {
                    const inIt = workingIn(order)
                    working.set(order.id, inIt.length > 0 ? inIt : [order])
                }

                return found(about([...working.values()].flat()))
            },
            send: async id => {
                const result = await this.#client.orders.cancelAll({ id })
                const canceled = result.canceledOrderIds.map(named)

                return sent({
                    count:
                        canceled.flatMap(({ orders }) => orders).length ||
                        canceled.length,
                    failed: result.failed.map(({ orderId, message }) => ({
                        ...named(orderId),
                        message,
                        mayHaveBeenSent: false,
                    })),
                    unknown: result.unknownOrderIds.map(named),
                    notTried: result.notAttemptedOrderIds.map(named),
                    isStopped: result.stopped,
                })
            },
        })
    }

    #held(position: HeldPosition): ShownPosition {
        return {
            position,
            price: this.#book.priceOf(position),
            profit: this.#book.profitOf(
                this.#book.positions.get(keyOfPosition(position)) ?? position,
            ),
        }
    }

    #closing(position: HeldPosition): What {
        return {
            kind: 'close',
            ...this.#held(position),
            exits: this.#book.exitsOf(position),
        }
    }

    /** Nothing is closed while one still works. */
    async #cancelExits(id: string, positions: HeldPosition[]): Promise<void> {
        const book = this.#book
        const { account } = book
        if (account.id !== id) {
            throw new NotSentError(
                'Another account is shown by now. Nothing was sent.',
            )
        }
        const working = () =>
            positions.flatMap(position => book.exitsOf(position))
        const ends = await Promise.allSettled(
            working().map(({ id: orderId }) =>
                this.#client.orders.cancel({ id, orderId: orderId ?? '' }),
            ),
        )
        const isLost = () => book.link !== 'live'
        await until(
            book,
            () =>
                book.account !== account || isLost() || working().length === 0,
            CANCELED_MS,
        )
        if (isLost() && working().length > 0) {
            await book.load()
        }
        if (book.account !== account || working().length > 0) {
            // One that went with another cannot be canceled itself, so an error only counts now.
            const failed = ends.find(end => end.status === 'rejected')
            throw new NotSentError(
                [
                    'An order of this position could not be canceled, so nothing was closed.',
                    ...(failed?.reason instanceof Error
                        ? [failed.reason.message]
                        : []),
                ].join(' '),
            )
        }
    }

    close(position: HeldPosition): void {
        const { symbol, assetClass } = position
        this.#ask({
            what: this.#closing(position),
            preview: async id => {
                const { wouldClose } =
                    await this.#client.positions.previewClose({
                        id,
                        symbol,
                        assetClass,
                    })

                return found(this.#closing(wouldClose))
            },
            send: async (id, { cancelsExits }) => {
                if (cancelsExits) {
                    await this.#cancelExits(id, [position])
                }
                const { order } = accepted(
                    await this.#client.positions.close({
                        id,
                        symbol,
                        assetClass,
                    }),
                )
                this.#keep(id, order)

                return sent({ order })
            },
        })
    }

    closeAll(): void {
        const about = (positions: HeldPosition[]): What => ({
            kind: 'closeAll',
            positions: positions.map(position => this.#held(position)),
            exits: positions.flatMap(position => this.#book.exitsOf(position)),
        })
        const named = (symbol: string): Named => ({ name: symbol, orders: [] })
        this.#ask({
            what: about([...this.#book.positions.values()]),
            preview: async id => {
                const { wouldClose } =
                    await this.#client.positions.previewCloseAll({ id })

                return found(about(wouldClose))
            },
            send: async (id, { cancelsExits }) => {
                if (cancelsExits) {
                    await this.#cancelExits(id, [
                        ...this.#book.positions.values(),
                    ])
                }
                const result = await this.#client.positions.closeAll({ id })

                return sent({
                    count: result.closed.length,
                    failed: result.failed.map(
                        ({ position, message, mayHaveBeenSent }) => ({
                            ...named(position.symbol),
                            message,
                            mayHaveBeenSent,
                        }),
                    ),
                    unknown: result.unknownSymbols.map(named),
                    notTried: result.notAttemptedSymbols.map(named),
                    isStopped: result.stopped,
                })
            },
        })
    }
}
