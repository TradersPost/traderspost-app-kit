import { type AccountBook, keyOfPosition } from '@traderspost/accounts'
import type { Market } from './market.ts'
import type { Stepped } from './overlay.ts'
import type { Quote } from './quote.ts'

/** The step the prices of an order go in: as the broker says, or as fine as the prices of the order are written, and that of a coin worth cents. */
export function minMoveOf(
    { ticker }: Market,
    quote: Quote,
    book: AccountBook,
    order: Stepped,
): number {
    const { symbol, assetClass } = order
    const position = book.positions.get(keyOfPosition(order))
    const isCharted =
        symbol === ticker.symbol && assetClass === ticker.assetClass
    const said = Number(
        (isCharted ? quote.minMove : undefined) ?? position?.minMove ?? 0,
    )
    if (said > 0) {
        return said
    }
    const isSmall = isCharted && quote.price !== null && quote.price < 1
    const decimals = [
        order.limitPrice,
        order.stopPrice,
        isSmall ? String(quote.price) : null,
    ].map(price => price?.split('.')[1]?.length ?? 0)

    return 10 ** -Math.max(2, ...decimals)
}

/** What a move of 1 is worth for one of the charted symbol: as the broker says, and 1 for what is priced by the piece. Null when it is not known. */
export function pointValueOf(
    { ticker }: Pick<Market, 'ticker'>,
    { pointValue }: Pick<Quote, 'pointValue'>,
): number | null {
    if (pointValue !== undefined) {
        return Number(pointValue)
    }

    return ['us_equity', 'crypto', 'forex'].includes(ticker.assetClass)
        ? 1
        : null
}
