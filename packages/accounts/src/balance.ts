// What an account is worth. No stream carries balances: they are read once, move with the live prices of the open positions, and are read
// again after the stream told of a fill, a close or another change of an order. Nothing is read on a timer.

import type { BrokerAccount, TradersPostClient } from '@traderspost/sdk'
import { idOf } from './accounts.ts'
import type { AccountBook, HeldPosition } from './book.ts'
import { hasCode } from './errors.ts'

type Timer = ReturnType<typeof setTimeout>

/** What the account is worth now. What the broker does not report is null. */
export interface Worth {
    /** What the amounts are in, as USD. */
    currency: string
    value: number
    day: number | null
    dayPercent: number | null
    open: number | null
    cash: number | null
    buyingPower: number | null
}

/** A broker needs a moment to book a fill, and some need longer than others. */
const READ_AFTER_MS = [2_000, 10_000]

export class Balance {
    state: 'loading' | 'ready' | 'unreported' | 'failed' = 'loading'
    /** What the broker said last. */
    told: BrokerAccount | null = null
    /** The live price of each position when the balance was read, by its key, or its first one after. */
    marks = new Map<string, number>()
    /** What positions made that changed or closed since the balance was read. */
    settled = 0
    asked = 0
    timers: Timer[] = []
    /** Whether something was traded that some brokers need longer to book. */
    #isTraded = false
    book: AccountBook
    onChange: () => void
    #client: TradersPostClient

    /** `onChange` is called after every read. */
    constructor(
        client: TradersPostClient,
        book: AccountBook,
        onChange: () => void,
    ) {
        this.#client = client
        this.book = book
        this.onChange = onChange
    }

    /** Another account, of which nothing is known yet. */
    clear(): void {
        this.stop()
        this.state = 'loading'
        this.told = null
        this.marks.clear()
        this.settled = 0
    }

    /** `positions` is a read of the positions that goes on at the same time, and ends when they are in the book. */
    async load(positions?: Promise<void>): Promise<void> {
        // The last read after a trade is still needed, as this one can be too early for a slow broker.
        const last = this.#isTraded ? this.timers.at(-1) : undefined
        this.timers.filter(timer => timer !== last).forEach(clearTimeout)
        this.timers = last === undefined ? [] : [last]
        const mine = ++this.asked
        const { account } = this.book
        try {
            const [told] = await Promise.all([
                this.#client.connectionAccounts.getBrokerAccount({
                    id: idOf(account),
                }),
                positions,
            ])
            if (mine !== this.asked) {
                return
            }
            this.told = told
            this.settled = 0
            this.marks.clear()
            for (const [key, position] of this.book.positions) {
                this.mark(key, this.#livePriceOf(position))
            }
            this.state = 'ready'
        } catch (error) {
            if (mine !== this.asked) {
                return
            }
            if (hasCode(error, 'broker_account_not_reported')) {
                this.state = 'unreported'
            } else {
                console.error(error)
                // The last balance stays, and says that it is old.
                this.state = 'failed'
            }
        }
        this.onChange()
    }

    /** The account itself could not be read. The last balance stays, and says that it is old. */
    fail(): void {
        this.stop()
        this.state = 'failed'
    }

    /** Reads nothing more, and takes no answer that is on its way. */
    stop(): void {
        this.asked++
        this.timers.forEach(clearTimeout)
        this.#isTraded = false
    }

    /** Never the price the broker gave with the position: it can be minutes late while the equity is not, or the live prices are. */
    #livePriceOf({ symbol }: HeldPosition): number | null {
        return this.book.prices.get(symbol) ?? null
    }

    mark(key: string, price: number | null): void {
        if (price === null) {
            this.marks.delete(key)
        } else {
            this.marks.set(key, price)
        }
    }

    /**
     * Reads it again soon: once when most brokers have booked the change, and after a trade once more for the slow ones. An order that only came,
     * changed or went moves no more than the buying power.
     */
    loadSoon(isTraded = true): void {
        if (this.state === 'unreported') {
            return
        }
        this.timers.forEach(clearTimeout)
        this.#isTraded ||= isTraded
        const { account } = this.book
        const waits = this.#isTraded ? READ_AFTER_MS : READ_AFTER_MS.slice(0, 1)
        this.timers = waits.map((wait, at) =>
            setTimeout(() => {
                if (account === this.book.account) {
                    this.#isTraded &&= at + 1 < waits.length
                    this.load()
                }
            }, wait),
        )
    }

    /** What a position adds to the equity the broker told. Nothing when that cannot be worked out: the next read has it. */
    movedBy([key, position]: [string, HeldPosition]): number {
        if ((position.valueCurrency ?? 'USD') !== 'USD') {
            return 0
        }
        if (!this.book.account.equityHasProfit) {
            return this.book.profitOf(position) ?? 0
        }
        const price = this.#livePriceOf(position)
        if (price === null || position.pointValue == null) {
            return 0
        }
        if (!this.marks.has(key)) {
            this.marks.set(key, price)
        }

        return (
            (price - (this.marks.get(key) ?? price)) *
            Number(position.quantity) *
            Number(position.pointValue) *
            (position.side === 'short' ? -1 : 1)
        )
    }

    get moved(): number {
        return [...this.book.positions].reduce(
            (sum, entry) => sum + this.movedBy(entry),
            0,
        )
    }

    /** Runs a change of the positions: what a closed one made stays in the balance, and a new one starts from its price now. `isTold` draws it after. */
    keep(change: () => void, isTold = false): void {
        const before = this.moved
        const old = new Map(this.book.positions)
        change()
        for (const key of new Set([
            ...old.keys(),
            ...this.book.positions.keys(),
        ])) {
            const was = old.get(key)
            const now = this.book.positions.get(key)
            if (was?.quantity !== now?.quantity || was?.side !== now?.side) {
                this.mark(
                    key,
                    now === undefined ? null : this.#livePriceOf(now),
                )
            }
        }
        this.settled += before - this.moved
        if (isTold) {
            this.onChange()
        }
    }

    /** Null before the first read. */
    get now(): Worth | null {
        const { told, book } = this
        if (told === null) {
            return null
        }
        const numberOf = (value: string | null | undefined) =>
            value == null ? null : Number(value)
        const value = Number(told.equity) + this.settled + this.moved
        const before = numberOf(told.previousEquity)

        return {
            currency: told.currency,
            value,
            day: before === null ? null : value - before,
            dayPercent:
                before !== null && before > 0
                    ? (100 * (value - before)) / before
                    : null,
            open: book.openProfit ?? numberOf(told.unrealizedPl),
            cash: numberOf(told.cash),
            buyingPower: numberOf(told.buyingPower?.stock),
        }
    }
}
