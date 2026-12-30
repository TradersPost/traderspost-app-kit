// What the fields of an order form come to: the order that is sent, the size by risk, and what is wrong with it.
// Only functions of what they are given, so that each rule can be tested by itself. What they find is said in English in `text.ts`.

import {
    type HeldPosition,
    type Instrument,
    profitAt,
} from '@traderspost/accounts'
import type {
    AssetClass,
    BrokerCapabilities,
    CreateOrderInput,
    OrderSide,
    OrderType,
    TickerAssetClass,
    TimeInForceInput,
} from '@traderspost/sdk'

/** What is in the form, as it was typed. */
export interface OrderFields {
    side: OrderSide
    /** An order type, or empty until the broker's are known. */
    type: string
    quantity: string
    /** The most the order may lose, which the quantity is then worked out from. */
    risk: string
    stop: string
    limit: string
    trail: 'amount' | 'percent'
    distance: string
    /** The prices of the take profit and the stop loss. */
    profit: string
    loss: string
    duration: string
    /** Whether a stock is also traded outside regular hours. */
    isExtended: boolean
}

export const EMPTY_FIELDS: OrderFields = {
    side: 'buy',
    type: '',
    quantity: '',
    risk: '',
    stop: '',
    limit: '',
    trail: 'amount',
    distance: '',
    profit: '',
    loss: '',
    duration: '',
    isExtended: false,
}

/** The fields with a price in them. */
export type PriceField = 'stop' | 'limit' | 'profit' | 'loss'

/** The order as numbers, for a chart to draw. */
export interface Draft {
    symbol: string
    assetClass: TickerAssetClass
    side: OrderSide
    quantity: number | null
    stop: number | null
    limit: number | null
    /** Where it gets in, or null for the price of the moment. */
    entry: number | null
    /** Whether it can have a take profit and a stop loss. */
    hasExits: boolean
    profit: number | null
    loss: number | null
}

export const hasStop = (type: string) => ['stop', 'stop_limit'].includes(type)
export const hasLimit = (type: string) => ['limit', 'stop_limit'].includes(type)
export const hasTrail = (type: string) => type === 'trailing_stop'

/** What the broker takes with an order for this. */
export interface Extras {
    hasExits: boolean
    hasExtended: boolean
}

export const extrasOf = (
    can: BrokerCapabilities | null,
    { assetClass }: Pick<Instrument, 'assetClass'>,
): Extras => ({
    hasExits: can?.bracketOrdersEnabled === true,
    hasExtended: can?.extendedHours === true && assetClass === 'us_equity',
})

/** The order as the API takes it. Only what its type and the broker have is in it, whatever else was typed. */
export function inputOf(
    { symbol, assetClass }: Pick<Instrument, 'symbol' | 'assetClass'>,
    fields: OrderFields,
    { hasExits, hasExtended }: Extras,
): CreateOrderInput {
    const { side, type, trail, isExtended } = fields
    const text = (name: PriceField | 'quantity' | 'distance') =>
        fields[name].trim()

    return {
        symbol,
        assetClass: assetClass as AssetClass,
        side,
        orderType: type as OrderType,
        quantity: text('quantity'),
        timeInForce: fields.duration as TimeInForceInput,
        ...(hasLimit(type) && text('limit')
            ? { limitPrice: text('limit') }
            : {}),
        ...(hasStop(type) && text('stop') ? { stopPrice: text('stop') } : {}),
        ...(hasTrail(type)
            ? trail === 'percent'
                ? { trailType: 'percent', trailPercent: text('distance') }
                : { trailType: 'amount', trailAmount: text('distance') }
            : {}),
        ...(hasExtended && isExtended ? { extendedHours: true } : {}),
        ...(hasExits && text('profit')
            ? { takeProfit: { limitPrice: text('profit') } }
            : {}),
        ...(hasExits && text('loss')
            ? { stopLoss: { stopPrice: text('loss') } }
            : {}),
    }
}

/** The number in a field, or null while there is none above zero. */
const numberIn = (text: string): number | null =>
    Number(text) > 0 ? Number(text) : null

export function draftOf(
    { symbol, assetClass }: Pick<Instrument, 'symbol' | 'assetClass'>,
    fields: OrderFields,
    hasExits: boolean,
): Draft {
    const stop = hasStop(fields.type) ? numberIn(fields.stop) : null
    const limit = hasLimit(fields.type) ? numberIn(fields.limit) : null

    return {
        symbol,
        assetClass,
        side: fields.side,
        quantity: numberIn(fields.quantity),
        stop,
        limit,
        entry: limit ?? stop,
        hasExits,
        profit: hasExits ? numberIn(fields.profit) : null,
        loss: hasExits ? numberIn(fields.loss) : null,
    }
}

/** The exits of an order at the price of now, so many steps away from it, as the API takes them. No steps are no exit. */
export function exitsAt(
    side: OrderSide,
    price: number,
    step: number,
    { profit, loss }: { profit: number; loss: number },
): Pick<CreateOrderInput, 'takeProfit' | 'stopLoss'> {
    const way = side === 'buy' ? 1 : -1
    // A step as 0.25 or 1e-5 says how many decimals its prices have.
    const decimals = (step.toFixed(10).replace(/0+$/, '').split('.')[1] ?? '')
        .length
    const at = (steps: number) =>
        ((Math.round(price / step) + steps) * step).toFixed(decimals)

    return {
        ...(profit > 0 ? { takeProfit: { limitPrice: at(way * profit) } } : {}),
        ...(loss > 0 ? { stopLoss: { stopPrice: at(-way * loss) } } : {}),
    }
}

/** What the rules go by besides the form. What is not known is null. */
export interface Known {
    can: BrokerCapabilities | null
    /** The price of what is ordered. */
    price: number | null
    /** What a move of 1 is worth for one of it. */
    pointValue: number | null
    buyingPower: number | null
    /** What is held of it already. */
    held: HeldPosition | undefined
}

/** The price an order gets in at. */
const entryOf = (draft: Draft, type: string, { price }: Known) =>
    hasStop(type) || hasLimit(type) ? draft.entry : price

/** What one of it makes from the entry to a price, or null when that cannot be told in dollars. */
function unitProfit(
    { symbol, assetClass, side }: Draft,
    entry: number | null,
    price: number | null,
    { pointValue }: Known,
): number | null {
    const isInDollars = assetClass !== 'crypto' || /USD[TC]?$/.test(symbol)

    return entry === null || price === null || !isInDollars
        ? null
        : profitAt(
              {
                  symbol,
                  assetClass,
                  side: side === 'buy' ? 'long' : 'short',
                  quantity: '1',
                  averageEntryPrice: String(entry),
                  pointValue: pointValue === null ? null : String(pointValue),
                  valueCurrency: 'USD',
              },
              price,
          )
}

/** What the order makes at a price. */
export function worthOf(
    draft: Draft,
    type: string,
    known: Known,
): (price: number) => number | null {
    const entry = entryOf(draft, type, known)

    return price => {
        const unit = unitProfit(draft, entry, price, known)

        return unit === null || draft.quantity === null
            ? null
            : unit * draft.quantity
    }
}

/**
 * Why an amount to risk gives no quantity:
 * - `amount`: it is no number above zero
 * - `loss`: there is no stop loss
 * - `price`: the price of the order is not known
 * - `worth`: what a move of the symbol is worth is not known
 * - `side`: the stop loss is on the wrong side of the price
 * - `small`: the smallest order would lose more, namely `loses`
 */
export type SizeProblem =
    | { reason: 'amount' | 'loss' | 'price' | 'worth' | 'side' }
    | { reason: 'small'; loses: number }

/** What the form comes to. */
export interface Summary {
    /** What is in the field, or what the risk allows. */
    quantity: string
    sizeProblem: SizeProblem | null
    /** The exits on the wrong side of the price, where a broker refuses them or fills them at once. */
    wrongExits: ('profit' | 'loss')[]
    /** What it costs, when that is more than the buying power. */
    tooMuch: number | null
    /** What the exits come to. */
    profit: number | null
    loss: number | null
    /** What the order is worth, or null for what is not paid in full, as futures are. */
    value: number | null
    /** What there is to pay for it. */
    buyingPower: number | null
    /** How much there is to win for each dollar at risk. */
    rewardToRisk: number | null
}

/** Sizes the order by what it may lose, and says what its exits and its size come to. */
export function summaryOf(
    draft: Draft,
    fields: OrderFields,
    known: Known,
): Summary {
    const entry = entryOf(draft, fields.type, known)
    const loss = unitProfit(draft, entry, draft.loss, known)
    const profit = unitProfit(draft, entry, draft.profit, known)
    const hasRisk = draft.hasExits && fields.risk.trim() !== ''
    const sized = hasRisk
        ? sizeFor(Number(fields.risk), draft, entry, loss, known)
        : fields.quantity
    const quantity = typeof sized === 'string' ? sized : ''
    const size = Number(quantity)
    const isSized = size > 0
    const isPaidFor = ['us_equity', 'crypto'].includes(draft.assetClass)

    return {
        quantity,
        sizeProblem: typeof sized === 'string' ? null : sized,
        // With an amount to risk, its problem says that of the stop loss.
        wrongExits: wrongExits(
            hasRisk ? { ...draft, loss: null } : draft,
            entry,
        ),
        tooMuch:
            isSized && isPaidFor ? tooMuchOf(draft, entry, size, known) : null,
        profit: isSized && profit !== null && profit > 0 ? profit * size : null,
        loss: isSized && loss !== null && loss < 0 ? loss * size : null,
        value: isSized && isPaidFor && entry !== null ? size * entry : null,
        buyingPower: isPaidFor ? known.buyingPower : null,
        rewardToRisk:
            loss === null || profit === null || loss >= 0 || profit <= 0
                ? null
                : profit / -loss,
    }
}

function wrongExits(
    { side, profit, loss }: Draft,
    entry: number | null,
): ('profit' | 'loss')[] {
    if (entry === null) {
        return []
    }
    const exits = [
        ['profit', profit, side === 'buy'],
        ['loss', loss, side !== 'buy'],
    ] as const

    return exits.flatMap(([name, price, isAbove]) =>
        price === null || (isAbove ? price > entry : price < entry)
            ? []
            : [name],
    )
}

/** The quantity that loses at most `risk` at the stop loss, or why there is none. `loss` is what one of it loses there. */
function sizeFor(
    risk: number,
    draft: Draft,
    entry: number | null,
    loss: number | null,
    { can }: Known,
): string | SizeProblem {
    if (!(risk > 0)) {
        return { reason: 'amount' }
    }
    if (draft.loss === null) {
        return { reason: 'loss' }
    }
    if (entry === null) {
        return { reason: 'price' }
    }
    if (loss === null) {
        return { reason: 'worth' }
    }
    if (loss >= 0) {
        return { reason: 'side' }
    }
    // Only coins are sized in parts: a broker takes no exits with a part of a share.
    const decimals =
        draft.assetClass === 'crypto' && can?.supportsFractional === true
            ? Math.min(can.fractionalMaxDecimals, 8)
            : 0
    const quantity = floorText(risk / -loss, decimals)

    return quantity === '0'
        ? { reason: 'small', loses: -loss / 10 ** decimals }
        : quantity
}

/** What an order costs, when that is more than there is. Only what adds to a position costs: the margin of futures is not known here. */
function tooMuchOf(
    { side }: Draft,
    entry: number | null,
    quantity: number,
    { buyingPower, held }: Known,
): number | null {
    if (entry === null || buyingPower === null) {
        return null
    }
    const isReducing =
        held !== undefined && (held.side === 'long') === (side === 'sell')
    const added = quantity - (isReducing ? Number(held.quantity) : 0)
    const cost = added * entry

    return cost > buyingPower ? cost : null
}

/** A quantity cut to its decimals, as it is sent: never more than was asked, and never written as 1e-7. */
export function floorText(quantity: number, decimals: number): string {
    const text = (
        Math.floor(quantity * 10 ** decimals * (1 + 1e-12)) /
        10 ** decimals
    ).toFixed(decimals)

    return decimals === 0 ? text : text.replace(/\.?0+$/, '')
}
