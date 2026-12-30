// What a dialog says of an order, an account or an option, in English, for any framework to draw.

import type { OptionStrike, OptionType, Order } from '@traderspost/sdk'
import type { Account } from './accounts.ts'
import type { Worth } from './balance.ts'
import type { OptionChain, StrikeRow } from './chain.ts'
import { hasCode, messageOf, needsReconnect } from './errors.ts'
import {
    amountText,
    CLASS_NAMES,
    durationText,
    plural,
    priceText,
    profitText,
    signedText,
    sizeOf,
    trailText,
    words,
} from './text.ts'

export interface Fact {
    name: string
    value: string
}

const DAY: Intl.DateTimeFormatOptions = { timeZone: 'UTC' }
const dateOf = (date: string) => new Date(`${date}T00:00:00Z`)

/** A day of the calendar, as 2027-01-15. */
export const dayText = (date: string): string =>
    new Intl.DateTimeFormat(undefined, { ...DAY, dateStyle: 'medium' }).format(
        dateOf(date),
    )

/** From here on a day comes back in the list with another year. */
const NEXT_YEAR_DAYS = 330

/** The day of an expiration, as short as it can be told from the others. */
export const expirationText = (date: string, days: number): string =>
    new Intl.DateTimeFormat(undefined, {
        ...DAY,
        month: 'short',
        day: 'numeric',
        ...(days >= NEXT_YEAR_DAYS ? { year: 'numeric' } : {}),
    }).format(dateOf(date))

export const awayText = (days: number): string =>
    days === 0 ? 'Today' : plural(days, 'day')

/** Said in place of the strikes while there are none. */
export const chainText = ({ state, ticker, error }: OptionChain): string =>
    state === 'none'
        ? `There are no options on ${ticker.symbol}.`
        : state === 'failed'
          ? messageOf(error)
          : 'Loading'

export const strikeText = ({ call, root }: StrikeRow): string =>
    `${amountText(call.price)}${root === null ? '' : ` ${root}`}`

/** A contract of the chain by what it is, as "AAPL Jan 15, 2027 340 call". */
export const contractText = (
    { ticker, date }: OptionChain,
    { price }: OptionStrike,
    type: OptionType,
): string => `${ticker.symbol} ${dayText(date)} ${amountText(price)} ${type}`

/** What is held, where less than zero is short: "Long 5". */
export const heldText = (quantity: number): string =>
    quantity === 0
        ? 'Flat'
        : `${quantity > 0 ? 'Long' : 'Short'} ${amountText(Math.abs(quantity))}`

/** What of an order is filled, as "2 of 5". The whole size while nothing is. */
export const filledText = (order: Order): string =>
    Number(order.filledQuantity) > 0
        ? `${amountText(order.filledQuantity)} of ${sizeOf(order)}`
        : sizeOf(order)

/** What an order says of itself, without what it has not. */
export function orderFacts(order: Order): Fact[] {
    const { limitPrice, stopPrice, strikePrice, fees } = order
    const facts: [name: string, value: string | null | undefined][] = [
        ['Kind', CLASS_NAMES[order.assetClass]],
        ['Limit price', limitPrice && priceText(limitPrice)],
        ['Stop price', stopPrice && priceText(stopPrice)],
        ['Trails by', trailText(order)?.replace(' trail', '')],
        [
            'Strike',
            strikePrice &&
                `${priceText(strikePrice)} ${order.optionType ?? ''}`.trim(),
        ],
        ['Expires', order.expirationDate && dayText(order.expirationDate)],
        ['Duration', durationText(order)],
        [
            'Works until',
            order.goodUntilDate &&
                dayText(order.goodUntilDate.toISOString().slice(0, 10)),
        ],
        [
            'Fees',
            fees &&
                [priceText(fees), order.feeCurrency].filter(Boolean).join(' '),
        ],
        ['Order ID', order.id],
        ['Your ID', order.clientOrderId],
    ]

    return facts.flatMap(([name, value]) => (value ? [{ name, value }] : []))
}

/** What happened to an order and when, the oldest first. */
export function orderHistory(order: Order): { name: string; at: Date }[] {
    const events: [name: string, at: Date | null | undefined][] = [
        ['Created', order.createdAt],
        ['Accepted', order.submittedAt],
        ['Filled', order.filledAt],
        ['Replaced by another order', order.replacedAt],
        ['Canceled', order.canceledAt],
        ['Expired', order.expiredAt],
        [
            words(order.status === 'rejected' ? 'rejected' : 'failed'),
            order.failedAt,
        ],
    ]

    return events
        .flatMap(([name, at]) => (at ? [{ name, at }] : []))
        .sort((a, b) => a.at.getTime() - b.at.getTime())
}

/** The names of all balances, for their places while they are read. */
export const BALANCE_NAMES = [
    'Account value',
    'Open profit',
    'Today',
    'Buying power',
    'Cash',
]

/** What an account is worth, without what its broker does not report. `profit` is there for what is one, for its color. */
export function balanceFacts({
    value,
    day,
    dayPercent,
    open,
    cash,
    buyingPower,
}: Worth): (Fact & { profit?: number | null })[] {
    const percent =
        dayPercent === null
            ? ''
            : ` (${dayPercent < 0 ? '−' : '+'}${Math.abs(dayPercent).toFixed(2)}%)`

    return [
        { name: 'Account value', value: signedText(value) },
        { name: 'Open profit', value: profitText(open), profit: open },
        { name: 'Today', value: `${profitText(day)}${percent}`, profit: day },
        { name: 'Buying power', value: signedText(buyingPower) },
        { name: 'Cash', value: signedText(cash) },
    ].filter(({ value: text }) => text !== '–')
}

/** Why the positions and orders of an account are not known, and what to do about it. */
export function unreadText(error: unknown, { broker }: Account): string {
    if (needsReconnect(error)) {
        return `Reconnect ${broker} to see your positions and orders.`
    }
    if (hasCode(error, 'connection_account_disabled')) {
        return 'Enable this account in TradersPost to see your positions and orders.'
    }

    return 'Your positions and orders could not be loaded.'
}
