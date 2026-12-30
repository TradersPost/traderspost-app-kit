import type { Quote } from '@traderspost/sdk'
import type { AccountBook } from './book.ts'
import type { LiveStream } from './live.ts'

/**
 * What a position is worth by a quote: its last trade, as in TradersPost itself. Null when nothing was traded: a bid or an ask is no price
 * somebody paid, and in a wide market it is far from one. The position then keeps the value its broker gave.
 */
export const priceIn = ({ last }: Pick<Quote, 'last'>): number | null =>
    last === null ? null : Number(last)

/** Keeps the live prices of what the account holds in its book. */
export function followQuotes(stream: LiveStream, book: AccountBook): void {
    let followed = ''
    let stop = () => {}
    book.onChange(() => {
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
        stop = stream.quotes(id, symbols, quoted => {
            const price = priceIn(quoted)
            if (price !== null && book.account.id === id) {
                book.priced(quoted.symbol, price)
            }
        })
    })
}
