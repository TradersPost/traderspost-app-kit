// The columns of the tables of positions and orders, in English, for any framework to draw.

import type { Order } from '@traderspost/sdk'
import type { AccountBook, HeldPosition } from './book.ts'
import { filledText } from './facts.ts'
import { orderTime } from './orders.ts'
import {
    amountText,
    capitalized,
    DURATION_NAMES,
    percentText,
    priceOrNone,
    profitText,
    sizeOf,
    statusOf,
    typeOf,
    waitsFor,
    wayOf,
    wayOfSide,
    when,
    words,
} from './text.ts'

export interface Column<Row> {
    /** Its head. */
    name: string
    isNumber?: boolean
    text: (row: Row) => string
    /** `up` or `down` for what is good or bad, or a buy or a sell. */
    way?: (row: Row) => string
    /** Said after it, smaller. */
    more?: (row: Row) => string
}

const SYMBOL = {
    name: 'Symbol',
    text: ({ symbol }: { symbol: string }) => symbol,
}
const SIDE = {
    name: 'Side',
    text: ({ side }: { side: string }) => capitalized(side),
    way: ({ side }: { side: string }) => wayOfSide(side),
}

export const positionColumns = (book: AccountBook): Column<HeldPosition>[] => [
    SYMBOL,
    SIDE,
    {
        name: 'Quantity',
        isNumber: true,
        text: ({ quantity }) => amountText(quantity),
    },
    {
        name: 'Average price',
        isNumber: true,
        text: position => priceOrNone(position.averageEntryPrice),
    },
    {
        name: 'Price',
        isNumber: true,
        text: position => priceOrNone(book.priceOf(position)),
    },
    {
        name: 'Open profit',
        isNumber: true,
        text: position => profitText(book.profitOf(position)),
        way: position => wayOf(book.profitOf(position)),
        more: position => percentText(position, book.priceOf(position)),
    },
]

const STATUS: Column<Order> = {
    name: 'Status',
    text: order => statusOf(order)[0],
    more: ({ rejectReason }) => rejectReason ?? '',
}

/** Of the orders that work. `nameOf` can say more of an order than its type, as that it is a stop loss. */
export const openOrderColumns = (
    nameOf: (order: Order) => string = typeOf,
): Column<Order>[] => [
    SYMBOL,
    SIDE,
    { name: 'Type', text: nameOf },
    { name: 'Quantity', isNumber: true, text: filledText },
    { name: 'Price', isNumber: true, text: waitsFor },
    {
        name: 'Duration',
        text: ({ timeInForce }) =>
            DURATION_NAMES[timeInForce] ?? words(timeInForce),
    },
    STATUS,
]

/** Of the orders that are over. */
export const pastOrderColumns = (): Column<Order>[] => [
    SYMBOL,
    SIDE,
    { name: 'Type', text: typeOf },
    { name: 'Quantity', isNumber: true, text: sizeOf },
    {
        name: 'Average fill',
        isNumber: true,
        text: order => priceOrNone(order.averageFillPrice),
    },
    STATUS,
    { name: 'Time', text: order => when(orderTime(order)) },
]

/** What a list says while there is nothing in it. */
export const EMPTY_TEXTS = {
    positions: [
        'No open positions',
        'What you buy or sell short is here, with its profit as the price moves.',
    ],
    open: [
        'No open orders',
        'Orders that wait for their price are here and on the chart.',
    ],
    past: [
        'No closed orders',
        'Orders that filled, were canceled or were refused are here.',
    ],
} as const
