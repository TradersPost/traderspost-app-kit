import type { Order } from '@traderspost/sdk'
import type { Account } from './accounts.ts'
import type { AccountBook } from './book.ts'

/** The parts of one order often fill within a moment: they are told together. */
const TOGETHER_MS = 500

/**
 * Tells when an order of the account in a book fills, also one that was sent elsewhere. What was filled before the book followed the account
 * is not told. After the stream was away it tells what filled meanwhile.
 */
export class FillWatch {
    #book: AccountBook
    #onFill: (order: Order, quantity: number, account: Account) => void
    #account: Account | undefined
    #since = 0
    /** How much of each order was filled. */
    #filled = new Map<string, number>()
    #waiting = new Map<string, ReturnType<typeof setTimeout>>()
    #stop: () => void

    /** `quantity` is what was filled since it was last told. */
    constructor(
        book: AccountBook,
        onFill: (order: Order, quantity: number, account: Account) => void,
    ) {
        this.#book = book
        this.#onFill = onFill
        this.#stop = book.onChange(() => this.#look())
        this.#look()
    }

    close(): void {
        this.#stop()
        this.#forget()
    }

    #forget(): void {
        for (const timer of this.#waiting.values()) {
            clearTimeout(timer)
        }
        this.#waiting.clear()
        this.#filled.clear()
    }

    #look(): void {
        const { account, orders } = this.#book
        if (account !== this.#account) {
            this.#forget()
            this.#account = account
            this.#since = Date.now()
        }
        for (const [id, order] of orders) {
            const filled = Number(order.filledQuantity)
            const before = this.#filled.get(id)
            if (before === undefined) {
                const at = order.filledAt ?? order.createdAt
                const isOld = at === null || at.getTime() < this.#since
                this.#filled.set(id, isOld ? filled : 0)
            }
            if (
                filled > (this.#filled.get(id) ?? 0) &&
                !this.#waiting.has(id)
            ) {
                this.#waiting.set(
                    id,
                    setTimeout(() => this.#tell(id, account), TOGETHER_MS),
                )
            }
        }
    }

    #tell(id: string, account: Account): void {
        this.#waiting.delete(id)
        const order = this.#book.orders.get(id)
        const filled = Number(order?.filledQuantity ?? 0)
        const quantity = filled - (this.#filled.get(id) ?? 0)
        this.#filled.set(id, filled)
        if (order !== undefined && quantity > 0) {
            this.#onFill(order, quantity, account)
        }
    }
}
