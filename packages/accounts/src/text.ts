// Positions and orders in English, and how prices and amounts are written. An app with words of its own leaves this out.

import type { Order, TickerAssetClass } from '@traderspost/sdk'
import type { HeldPosition } from './book.ts'
import type { EditableField } from './capabilities.ts'

export * from './columns.ts'
export * from './facts.ts'

export const amountText = (value: string | number): string =>
    Number(value).toLocaleString(undefined, { maximumFractionDigits: 8 })
/** A price, with more decimals when it is small. `like` is the price whose decimals it has, for the change of one. */
export const priceText = (
    value: string | number,
    like: string | number = value,
): string =>
    Number(value).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: Math.abs(Number(like)) < 10 ? 5 : 2,
    })
/** An amount of money, without its sign. */
export const moneyText = (value: number): string =>
    Math.abs(value).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })
export const capitalized = (text: string): string =>
    text.charAt(0).toUpperCase() + text.slice(1)

export const TYPE_NAMES: Record<string, string> = {
    market: 'Market',
    limit: 'Limit',
    stop: 'Stop',
    stop_limit: 'Stop limit',
    trailing_stop: 'Trailing stop',
}
export const DURATION_NAMES: Record<string, string> = {
    day: 'Day',
    gtc: 'Good till canceled',
    gtd: 'Good till date',
    opg: 'At the open',
    cls: 'At the close',
    ioc: 'Immediate or cancel',
    fok: 'Fill or kill',
}
/** The statuses that say too little to a trader. The others are said as they are. */
const STATUS_NAMES: Record<string, string> = {
    new: 'Working',
    held: 'Waiting',
    awaiting_parent_order: 'Waiting',
    partial: 'Partly filled',
    partial_filled: 'Partly filled',
    partially_filled: 'Partly filled',
    partially_filled_canceled: 'Partly filled, canceled',
    executed: 'Filled',
}
const STATUS_WAYS: Record<string, string> = {
    Working: 'on',
    'Partly filled': 'on',
    Filled: 'up',
    Rejected: 'down',
    Failed: 'down',
    Error: 'down',
}
export const EXIT_NAMES = { profit: 'Take profit', loss: 'Stop loss' } as const
/** Said of an account of which `arePricesRefused` is true. */
export const PRICES_REFUSED_NOTE =
    'Prices are not live. Your plan allows no more at once'
/** Said of an account of which `arePricesDelayed` is true. */
export const PRICES_DELAYED_NOTE = 'Delayed prices'
/** Why the table does not change by itself. The stream says nothing to the trader while it works. */
export const LINK_NOTES: Record<string, string> = {
    connecting: 'Connecting to live updates',
    lost: 'Live updates lost. Reconnecting',
    unsupported: 'No live updates for this account',
    refused: 'No live updates for this account',
    elsewhere: 'Live updates moved to another tab',
}

/** The time, with the day when it was not today and the year when it was not this one. */
export function when(at: number, now = new Date()): string {
    if (at === 0) {
        return '–'
    }
    const then = new Date(at)
    const isThisYear = then.getFullYear() === now.getFullYear()
    const day: Intl.DateTimeFormatOptions =
        then.toDateString() === now.toDateString()
            ? {}
            : {
                  month: 'short',
                  day: 'numeric',
                  ...(isThisYear ? {} : { year: 'numeric' }),
              }

    return new Intl.DateTimeFormat(undefined, {
        ...day,
        hour: 'numeric',
        minute: '2-digit',
    }).format(at)
}
export const words = (text: string) => capitalized(text.replaceAll('_', ' '))
export const priceOrNone = (price: string | number | null | undefined) =>
    price == null ? '–' : priceText(price)
export const profitText = (profit: number | null) =>
    profit === null ? '–' : `${profit < 0 ? '−' : '+'}${moneyText(profit)}`
/** An amount that can be below zero, as cash on margin is. */
export const signedText = (amount: number | null) =>
    amount === null ? '–' : `${amount < 0 ? '−' : ''}${moneyText(amount)}`
const withCurrency = (text: string, currency: string) =>
    currency === 'USD' ? text : `${text} ${currency}`
/** An amount of money, as $1,234.50 or 1,234.50 EUR. */
export const amountIn = (amount: number, currency: string): string =>
    withCurrency(
        currency === 'USD'
            ? `${amount < 0 ? '−' : ''}$${moneyText(amount)}`
            : signedText(amount),
        currency,
    )
/** What was made or lost, with its sign. A dash is one that is not known, which is not zero. */
export const profitIn = (profit: number | null, currency: string): string =>
    profit === null
        ? '–'
        : withCurrency(
              currency === 'USD'
                  ? `${profit < 0 ? '−' : '+'}$${moneyText(profit)}`
                  : profitText(profit),
              currency,
          )
/** A change in percent with its sign, or empty when it is not known. */
export const signedPercent = (percent: number | null): string =>
    percent === null
        ? ''
        : `${percent < 0 ? '−' : '+'}${Math.abs(percent).toFixed(2)}%`
/** "A", "A and B" or "A, B and C". */
export const listOf = (names: string[]): string =>
    new Intl.ListFormat('en-GB').format(names)
export const wayOf = (profit: number | null | undefined) =>
    !profit ? '' : profit < 0 ? 'down' : 'up'
export const sizeOf = (order: Order) =>
    order.notional === null
        ? amountText(order.quantity)
        : `$${priceText(order.notional)}`
export const plural = (count: number, one: string) =>
    `${count} ${one}${count === 1 ? '' : 's'}`

export function trailText({
    trailType: type,
    trailPrice: price,
    trailPercent: percent,
}: Order): string | null {
    if (type === null) {
        return null
    }

    return type === 'percent'
        ? `${percent}% trail`
        : `${priceText(price ?? '')} trail`
}

/** The price an order waits for. */
export const waitsFor = (order: Order): string =>
    [
        order.stopPrice === null ? null : priceText(order.stopPrice),
        order.limitPrice === null
            ? null
            : `${order.stopPrice === null ? '' : 'limit '}${priceText(order.limitPrice)}`,
        order.stopPrice === null ? trailText(order) : null,
    ]
        .filter(Boolean)
        .join(', ') || '–'

/** An order in one line, as "Buy 2 MNQH2027, limit 27,700.00". */
export function orderText(order: Order): string {
    const prices = [
        order.stopPrice === null ? null : `stop ${priceText(order.stopPrice)}`,
        order.limitPrice === null
            ? null
            : `limit ${priceText(order.limitPrice)}`,
        trailText(order),
    ].filter(Boolean)

    return `${capitalized(order.side)} ${sizeOf(order)} ${order.symbol}, ${prices.join(', ') || typeOf(order).toLowerCase()}`
}

export const FIELD_NAMES: Record<EditableField, string> = {
    quantity: 'Quantity',
    limitPrice: 'Limit price',
    stopPrice: 'Stop price',
    trailAmount: 'Trail distance',
    trailPercent: 'Trail percent',
    timeInForce: 'Duration',
}

export const fieldValue = (order: Order, field: EditableField): string =>
    (field === 'trailAmount' ? order.trailPrice : order[field]) ?? ''
export const fieldText = (field: EditableField, value: string): string =>
    field === 'timeInForce'
        ? (DURATION_NAMES[value] ?? words(value || '–'))
        : field === 'quantity'
          ? amountText(value)
          : field === 'trailPercent'
            ? `${value}%`
            : priceText(value)

export const positionText = (position: HeldPosition) =>
    `${capitalized(position.side)} ${amountText(position.quantity)} ${position.symbol}`

export const typeOf = (order: Order): string =>
    TYPE_NAMES[order.type] ?? words(order.type)
export const durationText = (order: Order): string =>
    `${DURATION_NAMES[order.timeInForce] ?? words(order.timeInForce)}${order.extendedHours ? ', also outside regular hours' : ''}`
/** What an order waits for, by the name of what it does. */
export const aboutText = (order: Order, name = typeOf(order)): string =>
    [name, waitsFor(order).replace('–', '')].join(' ').trim()

/** The status of an order, and how that is colored. */
export function statusOf({ status }: Order): [name: string, state: string] {
    const name = STATUS_NAMES[status] ?? words(status)

    return [name, STATUS_WAYS[name] ?? '']
}
/** Which of the two colors the side of an order or a position has. */
export const wayOfSide = (side: string): 'up' | 'down' =>
    ['buy', 'long'].includes(side) ? 'up' : 'down'

/** How far the price went from the average price, in the way of the position. */
export function percentText(
    { averageEntryPrice, side }: HeldPosition,
    price: number | null,
): string {
    const entry = Number(averageEntryPrice ?? 0)
    if (price === null || !(entry > 0)) {
        return ''
    }
    const percent = ((price - entry) / entry) * (side === 'short' ? -100 : 100)
    const text = Math.abs(percent).toFixed(2)

    return `${Number(text) === 0 ? '' : percent < 0 ? '−' : '+'}${text}%`
}

/** A moment to the second, always with its day. */
export const momentText = (at: Date): string =>
    new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'medium',
    }).format(at)

/** What a symbol is. */
export const CLASS_NAMES: Partial<Record<TickerAssetClass, string>> = {
    us_equity: 'Stock',
    crypto: 'Crypto',
    futures: 'Future',
    forex: 'Forex',
    index: 'Index',
    option: 'Option',
    index_options: 'Index option',
}
