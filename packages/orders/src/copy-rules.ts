// What an order in one account comes to in another account of the same person. Only functions of what they are given.

import { type AccountBook, isWorking } from '@traderspost/accounts'
import type {
    AssetClass,
    BrokerCapabilities,
    CreateOrderInput,
    Order,
    StopLossLegInput,
} from '@traderspost/sdk'
import { exact } from './ledger.ts'
import { floorText } from './rules.ts'

/** How much of the source an account gets. */
export interface CopySize {
    /** For each one in the source: 1 is the same, 0.5 is half. */
    ratio: number
    /** The largest position in one symbol, long or short. */
    max: number
}

/** How many decimals a quantity can have. Contracts are whole, and shares too unless the source has parts of one. */
export function decimalsFor(
    can: BrokerCapabilities | null,
    assetClass: string,
    quantity: number,
): number {
    const hasParts =
        ['crypto', 'crypto_futures'].includes(assetClass) ||
        (assetClass === 'us_equity' && !Number.isInteger(quantity))

    return hasParts && can?.supportsFractional === true
        ? Math.min(can.fractionalMaxDecimals, 8)
        : 0
}

/** A part of a quantity: never more than the ratio says. */
export const partOf = (
    quantity: number,
    ratio: number,
    decimals: number,
): number => Number(floorText(quantity * ratio, decimals))

/** What an account should hold when the source holds this. Short is a negative number. */
export const shouldHold = (
    held: number,
    { ratio, max }: CopySize,
    decimals: number,
): number =>
    Math.sign(held) * Math.min(partOf(Math.abs(held), ratio, decimals), max) ||
    0

/** The quantity of an order as the API takes it. */
export const quantityText = (quantity: number): string =>
    floorText(exact(quantity), 9)

/** A market order for something. */
export const marketOrder = (
    { symbol, assetClass }: Pick<Order, 'symbol' | 'assetClass'>,
    /** What to sell is a negative number. */
    quantity: number,
): CreateOrderInput => ({
    symbol,
    assetClass: assetClass as AssetClass,
    side: quantity > 0 ? 'buy' : 'sell',
    orderType: 'market',
    quantity: quantityText(Math.abs(quantity)),
})

/** The prices of an order, as a change of one takes them. */
export type Prices = Pick<
    CreateOrderInput,
    'limitPrice' | 'stopPrice' | 'trailAmount' | 'trailPercent'
>
export const pricesOf = (order: Order): Prices => ({
    ...(order.limitPrice === null ? {} : { limitPrice: order.limitPrice }),
    ...(order.stopPrice === null || order.type === 'trailing_stop'
        ? {}
        : { stopPrice: order.stopPrice }),
    ...(order.trailType === 'amount' && order.trailPrice !== null
        ? { trailAmount: order.trailPrice }
        : {}),
    ...(order.trailType === 'percent' && order.trailPercent !== null
        ? { trailPercent: order.trailPercent }
        : {}),
})

/** The same order for another broker. */
export function copyOf(
    order: Order,
    quantity: number,
    can: BrokerCapabilities,
): CreateOrderInput {
    // Until a date is until canceled: the source ends it on its day, and the copy with it.
    const duration = order.timeInForce === 'gtd' ? 'gtc' : order.timeInForce

    return {
        ...marketOrder(order, quantity),
        side: order.side,
        orderType: order.type,
        ...pricesOf(order),
        ...(order.trailType === null ? {} : { trailType: order.trailType }),
        ...(can.timeInForces.includes(duration)
            ? { timeInForce: duration }
            : {}),
        ...(order.extendedHours && can.extendedHours
            ? { extendedHours: true }
            : {}),
    }
}

/** The exits that wait for an entry. Some brokers tell of them as orders of their own, a moment before or after it. */
export const exitsOf = (order: Order, book: AccountBook): Order[] =>
    order.legs.length > 0
        ? order.legs
        : [...book.orders.values()].filter(
              one =>
                  order.id !== null &&
                  one.parentOrderId === order.id &&
                  isWorking(one),
          )

const EXITS: Partial<Record<string, number>> = { bracket: 2, oto: 1 }

/** Whether it is one of several orders that belong together, and the others were not told yet: it can be the entry or an exit. */
export const isAlone = (order: Order, book: AccountBook): boolean =>
    order.parentOrderId === null &&
    exitsOf(order, book).length < (EXITS[order.orderClass ?? ''] ?? 0)

/** The take profit and the stop loss that came with an order, when the broker takes them with one too. Null when it does not. */
export function exitsWith(
    legs: Order[],
    can: BrokerCapabilities,
): Pick<CreateOrderInput, 'takeProfit' | 'stopLoss'> | null {
    const profits = legs.filter(({ type }) => type === 'limit')
    const losses = legs.filter(({ type }) =>
        ['stop', 'stop_limit'].includes(type),
    )
    const [profit] = profits
    const [loss] = losses
    if (
        legs.length === 0 ||
        profits.length > 1 ||
        losses.length > 1 ||
        profits.length + losses.length !== legs.length ||
        !can.bracketOrdersEnabled ||
        (legs.length === 1 && !can.orderClasses.includes('oto'))
    ) {
        return null
    }

    return {
        ...(profit?.limitPrice == null
            ? {}
            : { takeProfit: { limitPrice: profit.limitPrice } }),
        ...(loss === undefined
            ? {}
            : {
                  stopLoss: {
                      type: loss.type,
                      ...pricesOf(loss),
                  } as StopLossLegInput,
              }),
    }
}

/** Whether two orders are for the same, whatever their size. */
export const isSameKind = (one: Order, other: Order): boolean =>
    one.symbol === other.symbol &&
    one.assetClass === other.assetClass &&
    one.side === other.side &&
    one.type === other.type &&
    (['limitPrice', 'stopPrice', 'trailPrice', 'trailPercent'] as const).every(
        name => Number(one[name]) === Number(other[name]),
    )
