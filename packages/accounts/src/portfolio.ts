import type { Order, TradersPostClient, TradingMode } from '@traderspost/sdk'
import type { Account } from './accounts.ts'
import type { Worth } from './balance.ts'
import { AccountBook, type HeldPosition } from './book.ts'
import type { LiveSource } from './live.ts'
import { keyOfPosition, orderTime } from './orders.ts'
import { SharedQuotes } from './quotes.ts'
import { Store } from './store.ts'

/** What accounts are worth together. */
export interface Total {
    currency: string
    accounts: Account[]
    value: number
    /** What changed today and what is open, of the accounts that say so. Null when none does. */
    day: number | null
    /** Of what those accounts started the day with. */
    dayPercent: number | null
    open: number | null
    /** The accounts whose part is not in `day` or in `open`, for the app to say so. */
    dayWithout: Account[]
    openWithout: Account[]
}

/** One symbol, in all the accounts that hold it. */
export interface Holding extends Pick<HeldPosition, 'symbol' | 'assetClass'> {
    /** What is held long minus what is held short. */
    quantity: number
    /** The price of the last trade, as the first account that has one knows it. */
    price: number | null
    /** Null when that of one account is not known. */
    profit: number | null
    /** What the profits are in, or null when the accounts differ in that. `profit` is null then too. */
    currency: string | null
    parts: { book: AccountBook; position: HeldPosition }[]
}

const sumOf = (parts: (number | null)[]): number | null =>
    parts.reduce<number | null>(
        (sum, part) => (part === null ? sum : (sum ?? 0) + part),
        null,
    )
const wholeOf = (parts: (number | null)[]): number | null =>
    parts.includes(null) ? null : sumOf(parts)

/** Several accounts at once, each with a book of its own. It only reads. */
export class Portfolio extends Store {
    /** In the order of the accounts. */
    readonly books: AccountBook[] = []
    #open: (account: Account) => AccountBook

    /** With `{ history: false }` the orders that are over are not read: a read less at the broker of each account. */
    constructor(
        client: TradersPostClient,
        stream: LiveSource,
        accounts: Account[],
        options: { history?: boolean } = {},
    ) {
        super()
        const quotes = new SharedQuotes(stream)
        this.#open = account => {
            const book = new AccountBook(client, stream, quotes, options)
            book.onChange(() => this.changed())
            book.follow(account)

            return book
        }
        for (const account of accounts.filter(({ id }) => id !== undefined)) {
            this.add(account)
        }
    }

    /** The book of one more account, or the one it has already. Each is read at the broker, so an app need not start with accounts it does not show. */
    add(account: Account): AccountBook {
        const known = this.books.find(book => book.account.id === account.id)
        if (known !== undefined) {
            return known
        }
        const book = this.#open(account)
        this.books.push(book)

        return book
    }

    /** The books with money of one kind. Paper is no money, so the two are never one sum. */
    of(mode: TradingMode): AccountBook[] {
        return this.books.filter(({ account }) => account.mode === mode)
    }

    /** What the accounts of these books are worth, in each currency. One whose balance is not known is in none. */
    totals(books: AccountBook[]): Total[] {
        const known = new Map<string, { account: Account; worth: Worth }[]>()
        for (const { account, balance } of books) {
            const worth = balance.now
            if (worth !== null) {
                const others = known.get(worth.currency) ?? []
                known.set(worth.currency, [...others, { account, worth }])
            }
        }

        return [...known].map(([currency, all]) => {
            const without = (name: 'day' | 'open') =>
                all
                    .filter(({ worth }) => worth[name] === null)
                    .map(({ account }) => account)
            const day = sumOf(all.map(({ worth }) => worth.day))
            const before = sumOf(
                all.map(({ worth }) =>
                    worth.day === null ? null : worth.value - worth.day,
                ),
            )

            return {
                currency,
                accounts: all.map(({ account }) => account),
                value: all.reduce((sum, { worth }) => sum + worth.value, 0),
                day,
                dayPercent:
                    day !== null && before !== null && before > 0
                        ? (100 * day) / before
                        : null,
                open: sumOf(all.map(({ worth }) => worth.open)),
                dayWithout: without('day'),
                openWithout: without('open'),
            }
        })
    }

    /** What the accounts of these books hold, by symbol. */
    holdings(books: AccountBook[]): Holding[] {
        const found = new Map<string, Holding['parts']>()
        for (const book of books) {
            for (const position of book.positions.values()) {
                const key = keyOfPosition(position)
                found.set(key, [...(found.get(key) ?? []), { book, position }])
            }
        }

        return [...found.values()].flatMap(parts => {
            const [first] = parts
            if (first === undefined) {
                return []
            }
            const { symbol, assetClass } = first.position
            const currencies = new Set(
                parts.map(({ position }) => position.valueCurrency ?? 'USD'),
            )
            const [currency = null] = currencies.size === 1 ? currencies : []
            const prices = parts.map(({ book, position }) =>
                book.priceOf(position),
            )

            return [
                {
                    symbol,
                    assetClass,
                    quantity: Number(
                        parts
                            .reduce(
                                (sum, { position: { side, quantity } }) =>
                                    sum +
                                    Number(quantity) *
                                        (side === 'short' ? -1 : 1),
                                0,
                            )
                            .toFixed(10),
                    ),
                    price: prices.find(price => price !== null) ?? null,
                    profit:
                        currency === null
                            ? null
                            : wholeOf(
                                  parts.map(({ book, position }) =>
                                      book.profitOf(position),
                                  ),
                              ),
                    currency,
                    parts,
                },
            ]
        })
    }

    /** The orders that still work, the newest first. */
    working(books: AccountBook[]): { book: AccountBook; order: Order }[] {
        return books
            .flatMap(book => book.working.map(order => ({ book, order })))
            .sort((a, b) => orderTime(b.order) - orderTime(a.order))
    }

    /** Stops following the accounts, for good. */
    close(): void {
        for (const book of this.books) {
            book.close()
        }
    }
}
