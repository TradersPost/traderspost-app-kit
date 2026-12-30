// What a book holds, with every fill in it that was told. Brokers tell of a fill and of the position it leads to one after the other, and in any
// order: between the two the position alone is wrong.

import {
    type AccountBook,
    isWorking,
    keyOfPosition,
} from '@traderspost/accounts'
import type { Order } from '@traderspost/sdk'

/** How long after a fill the position has to be told. From then on it is right by itself. */
const TOLD_MS = 5_000

export const signOf = ({ side }: Pick<Order, 'side'>): 1 | -1 =>
    side === 'buy' ? 1 : -1
export const isZero = (quantity: number) => Math.abs(quantity) < 1e-9
/** Without what adding decimals leaves behind. */
export const exact = (quantity: number) => Number(quantity.toFixed(9))
export const leftOf = (order: Order) =>
    exact(Number(order.quantity) - Number(order.filledQuantity))

const createdAt = (order: Order) => order.createdAt?.getTime() ?? 0

/** An order that is new or not what it was. */
export interface Change {
    order: Order
    isFirst: boolean
    /** What was held right before, short as a negative number. */
    before: number
    /** How much of it was filled since the last time. */
    filled: number
}

export class Ledger {
    readonly book: AccountBook
    hasBegun = false
    #held = new Map<string, number>()
    #seen = new Map<string, Order>()
    /** When the last order was made that was there at the start, by the clock of the broker. */
    #newest = 0
    #timers = new Map<string, ReturnType<typeof setTimeout>>()
    #onSettled: () => void

    constructor(book: AccountBook, onSettled: () => void) {
        this.book = book
        this.#onSettled = onSettled
    }

    /** Whether the book is known, and changes of it arrive. */
    get isSure(): boolean {
        return this.book.read === 'ready' && this.book.link === 'live'
    }

    /** What the broker says is held, short as a negative number. */
    told(key: string): number {
        const position = this.book.positions.get(key)

        return position === undefined
            ? 0
            : Number(position.quantity) * (position.side === 'short' ? -1 : 1)
    }

    /** What is held with every fill that was told. */
    held(key: string): number {
        return this.#held.get(key) ?? 0
    }

    /** Takes what is there as it is. */
    begin(): void {
        this.close()
        this.hasBegun = true
        for (const key of this.book.positions.keys()) {
            this.#held.set(key, this.told(key))
        }
        for (const [id, order] of this.book.orders) {
            this.#seen.set(id, order)
            this.#newest = Math.max(this.#newest, createdAt(order))
        }
    }

    /** Tells of each order that changed since the last time, the oldest first. */
    update(visit: (change: Change) => void): void {
        if (!this.hasBegun || !this.isSure) {
            return
        }
        const changed = [...this.book.orders]
            .filter(
                ([id, order]) =>
                    order.status !== 'draft' && this.#seen.get(id) !== order,
            )
            .sort(([, one], [, other]) => createdAt(one) - createdAt(other))
        for (const [id, order] of changed) {
            const known = this.#seen.get(id)
            this.#seen.set(id, order)
            // A later read can bring one from before the start.
            const isOld =
                known === undefined &&
                order.createdAt !== null &&
                createdAt(order) < this.#newest
            const key = keyOfPosition(order)
            const before = this.held(key)
            const filled = isOld
                ? 0
                : Math.max(
                      0,
                      exact(
                          Number(order.filledQuantity) -
                              Number(known?.filledQuantity ?? 0),
                      ),
                  )
            if (filled > 0) {
                this.#held.set(key, exact(before + signOf(order) * filled))
                this.#settleSoon(key)
            }
            visit({
                order,
                isFirst: known === undefined && !isOld,
                before,
                filled,
            })
        }
        for (const key of new Set([
            ...this.book.positions.keys(),
            ...this.#held.keys(),
        ])) {
            if (
                !isZero(this.held(key) - this.told(key)) &&
                !this.#timers.has(key)
            ) {
                this.#settleSoon(key)
            }
        }
    }

    #settleSoon(key: string): void {
        clearTimeout(this.#timers.get(key))
        this.#timers.set(
            key,
            setTimeout(() => {
                this.#timers.delete(key)
                if (this.isSure) {
                    this.#held.set(key, this.told(key))
                    this.#onSettled()
                }
            }, TOLD_MS),
        )
    }

    /** Whether an order was told of by now: of several that come at once, the later ones were not. */
    hasSeen({ id }: Order): boolean {
        return this.#seen.has(id ?? '')
    }

    /** The orders that work in a symbol. */
    working(key: string): Order[] {
        return [...this.book.orders.values()].filter(
            order => keyOfPosition(order) === key && isWorking(order),
        )
    }

    close(): void {
        this.hasBegun = false
        this.#timers.forEach(clearTimeout)
        this.#timers.clear()
        this.#held.clear()
        this.#seen.clear()
    }
}
