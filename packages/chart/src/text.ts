// What a dialog says of a symbol, in English. An app with words of its own leaves this out.

import { OWN_CLASSES, optionOf } from '@traderspost/accounts'
import {
    amountText,
    CLASS_NAMES,
    dayText,
    priceText,
} from '@traderspost/accounts/text'
import type { SymbolDetails } from './details.ts'

const MARKET_NAMES = {
    open: 'Market open',
    pre: 'Pre-market',
    post: 'After hours',
    closed: 'Market closed',
}

/** Whether its market trades now. Prices that are late say that instead. */
export const marketText = ({ quote, market }: SymbolDetails): string =>
    quote.status === 'delayed' ? 'Delayed prices' : MARKET_NAMES[market]

/** What it is, in one line. Null while its name is on its way. */
export function symbolText({
    symbol,
    assetClass,
    ticker,
    about,
    isLoading,
}: SymbolDetails): string | null {
    const option = optionOf(symbol)
    const name =
        option === null
            ? ticker?.description || about
            : `${option.root} ${amountText(option.strike)} ${option.kind}`

    return name || !isLoading
        ? [name, CLASS_NAMES[assetClass], ticker?.exchange]
              .filter(Boolean)
              .join(' · ')
        : null
}

const volumeText = (volume: number): string =>
    volume.toLocaleString(undefined, {
        notation: volume >= 1_000_000 ? 'compact' : 'standard',
        maximumFractionDigits: 2,
    })

/** The bid, the ask and what is between them, each null while it is not known. */
export function spreadFacts({
    quote: { bid = null, ask = null },
}: SymbolDetails): { name: string; value: string | null }[] {
    const spread =
        bid === null || ask === null
            ? null
            : Number((Number(ask) - Number(bid)).toFixed(8))

    return [
        { name: 'Bid', value: bid && priceText(bid) },
        { name: 'Ask', value: ask && priceText(ask) },
        { name: 'Spread', value: spread === null ? null : priceText(spread) },
    ]
}

/** What there is to know of its kind, each null while it is not known: which ones there are does not wait for them. */
export function symbolFacts(
    details: SymbolDetails,
): { name: string; value: string | null }[] {
    const { assetClass, ticker, quote, days, change, source, hasDays } = details
    const today = days.at(-1)
    const step = quote.minMove ?? ticker?.minMove ?? null
    const worth = quote.pointValue ?? ticker?.pointValue ?? null
    const { expires } = details
    // Others are priced by the piece, and do not expire.
    const isContract =
        !OWN_CLASSES.includes(assetClass) && assetClass !== 'index'
    const ofDays: [name: string, value: string | null][] = [
        [
            'Open',
            today === undefined || change?.isNextDay
                ? null
                : priceText(today.open),
        ],
        [
            'Close before',
            change?.before == null ? null : priceText(change.before),
        ],
        ['Volume', today?.volume ? volumeText(today.volume) : null],
    ]
    const ofContracts: typeof ofDays = [
        ['Expires', expires && dayText(expires)],
        ['Smallest move', step && amountText(step)],
        ['A move of 1 is worth', worth && amountText(worth)],
        [
            'The smallest move is worth',
            worth === null || step === null
                ? null
                : priceText(Number((Number(worth) * Number(step)).toFixed(8))),
        ],
    ]

    return [
        ...(hasDays ? ofDays : []),
        ...(isContract ? ofContracts : []),
        ...(hasDays ? [['Daily prices from', source || null] as const] : []),
    ].map(([name, value]) => ({ name, value }))
}
