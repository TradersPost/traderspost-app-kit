import type { Quote } from '@traderspost/sdk'
import type { AccountBook } from './book.ts'
import type { LiveSource } from './live.ts'

/** Where live quotes come from: the stream, or something in front of it. */
export type Quoting = Pick<LiveSource, 'quotes'>

/**
 * What a position is worth by a quote: its last trade, as in TradersPost itself. Null when nothing was traded: a bid or an ask is no price
 * somebody paid, and in a wide market it is far from one. The position then keeps the value its broker gave.
 */
export const priceIn = ({ last }: Pick<Quote, 'last'>): number | null =>
    last === null ? null : Number(last)

/** Keeps the live prices of what the account holds in its book. Gives how to stop. */
export function followQuotes(stream: Quoting, book: AccountBook): () => void {
    let followed = ''
    let stop = () => {}
    const forget = book.onChange(() => {
        const { id } = book.account
        const symbols = [
            ...new Set([...book.positions.values()].map(p => p.symbol)),
        ].sort()
        const wanted = [id, ...symbols].join()
        if (wanted === followed) {
            return
        }
        followed = wanted
        stop()
        book.arePricesRefused = false
        book.arePricesDelayed = false
        const delayed = new Set<string>()
        stop = stream.quotes(
            id,
            symbols,
            quoted => {
                if (book.account.id !== id) {
                    return
                }
                if (quoted.status === 'delayed') {
                    delayed.add(quoted.symbol)
                } else {
                    delayed.delete(quoted.symbol)
                }
                if (book.arePricesDelayed !== delayed.size > 0) {
                    book.arePricesDelayed = delayed.size > 0
                    book.changed()
                }
                const price = priceIn(quoted)
                if (price !== null) {
                    book.priced(quoted.symbol, price)
                }
            },
            () => {
                book.arePricesRefused = true
                book.changed()
            },
        )
    })

    return () => {
        forget()
        stop()
    }
}

/** A subscription for more symbols than this is split, so that one over the limit of a plan does not take all prices with it. */
const SYMBOLS_AT_ONCE = 50

interface Asked {
    symbols: string[]
    onQuote: (quote: Quote) => void
    onRefused: (() => void) | undefined
}

/**
 * The quotes for several accounts. Those that get them from TradersPost, as their broker streams none, share their subscriptions: a plan
 * allows only so many, and ten accounts often hold the same future.
 */
export class SharedQuotes implements Quoting {
    #stream: LiveSource
    #asked = new Set<Asked>()
    #last = new Map<string, Quote>()
    /** How to stop each subscription, by its symbols. */
    #open = new Map<string, () => void>()
    #isWaiting = false

    constructor(stream: LiveSource) {
        this.#stream = stream
    }

    quotes(
        account: string | undefined,
        symbols: string[],
        onQuote: (quote: Quote) => void,
        onRefused?: () => void,
    ): () => void {
        if (this.#stream.quotesOf(account) !== undefined) {
            return this.#stream.quotes(account, symbols, onQuote, onRefused)
        }
        const asked: Asked = { symbols, onQuote, onRefused }
        this.#asked.add(asked)
        // The stream sends the last quote only to a new subscription.
        for (const symbol of symbols) {
            const last = this.#last.get(symbol)
            if (last !== undefined) {
                onQuote(last)
            }
        }
        this.#updateSoon()

        return () => {
            this.#asked.delete(asked)
            this.#updateSoon()
        }
    }

    /** Once for all that changes together. */
    #updateSoon(): void {
        if (!this.#isWaiting) {
            this.#isWaiting = true
            queueMicrotask(() => {
                this.#isWaiting = false
                this.#update()
            })
        }
    }

    #update(): void {
        const all = [
            ...new Set([...this.#asked].flatMap(({ symbols }) => symbols)),
        ].sort()
        const wanted = new Map<string, string[]>()
        for (let at = 0; at < all.length; at += SYMBOLS_AT_ONCE) {
            const symbols = all.slice(at, at + SYMBOLS_AT_ONCE)
            wanted.set(symbols.join(), symbols)
        }
        const old = [...this.#open].filter(([key]) => !wanted.has(key))
        for (const [key, symbols] of wanted) {
            if (!this.#open.has(key)) {
                this.#open.set(
                    key,
                    this.#stream.quotes(
                        undefined,
                        symbols,
                        quote => this.#received(quote),
                        () => this.#refused(symbols),
                    ),
                )
            }
        }
        // After the new ones, so that no price is missed.
        for (const [key, stop] of old) {
            stop()
            this.#open.delete(key)
        }
        for (const symbol of this.#last.keys()) {
            if (!all.includes(symbol)) {
                this.#last.delete(symbol)
            }
        }
    }

    #refused(refused: string[]): void {
        for (const { symbols, onRefused } of this.#asked) {
            if (symbols.some(symbol => refused.includes(symbol))) {
                onRefused?.()
            }
        }
    }

    #received(quote: Quote): void {
        this.#last.set(quote.symbol, quote)
        for (const { symbols, onQuote } of this.#asked) {
            if (symbols.includes(quote.symbol)) {
                onQuote(quote)
            }
        }
    }
}
