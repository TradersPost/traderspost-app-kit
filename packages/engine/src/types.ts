// What goes into a run and what comes out of it. Prices, sizes and money are numbers: this is an estimate of the past, not an order.

export type Side = 'long' | 'short'
export type OrderSide = 'buy' | 'sell'

/** One candle that is closed. The same as a `ChartBar` of `@traderspost/accounts`. */
export interface Bar {
    /** When it opened, in milliseconds. */
    time: number
    open: number
    high: number
    low: number
    close: number
    volume?: number
}

export interface Instrument {
    symbol: string
    /** The smallest step of its price. */
    minMove: number
    /** What one unit makes when the price goes up by 1: 1 for a stock, 20 for NQ. */
    pointValue: number
    /** The smallest step of a quantity: 1 for a stock or a future, less for crypto. */
    quantityStep: number
}

/** How much an entry buys when it does not say so itself. */
export type Size =
    | { quantity: number }
    /** For this much money. */
    | { cash: number }
    /** For this part of what the account is worth: 10 is a tenth. */
    | { percentOfEquity: number }

export type Commission =
    { percent: number } | { perUnit: number } | { perOrder: number }

export interface Settings {
    /** What the account starts with. */
    capital: number
    size: Size
    commission: Commission
    /** How many steps of the price a market or a stop order fills worse. */
    slippage: number
    /** How many entries can be open in one direction at a time. */
    entries: number
    /** What part of the value of a position the account must have: 1 is all of it, 0.1 a tenth, 0 is not checked. */
    margin: number
    /** What happens to an entry the account cannot pay for. It is made smaller, or there is a margin call: it is refused when it is given, and when the money runs out later, a part of the position is closed. */
    shortOfMoney: 'smaller' | 'margin call'
    /** An order is filled from the open of the next bar on, or already at the close of the bar that gave it. */
    fillAt: 'next open' | 'close'
    /** An exit of one entry closes that one, or the oldest that is open. */
    closes: 'its entry' | 'oldest first'
}

/** A price, or how far it is from the price of the entry. */
export type Level = number | { points: number } | { percent: number }

export interface Trail {
    /** How far the stop stays behind the best price. */
    by: { points: number } | { percent: number }
    /** The price at which it starts. Left out, it starts with the entry. */
    after?: Level
}

export interface Exit {
    takeProfit?: Level
    stopLoss?: Level
    trail?: Trail
}

/** Orders are known by their id. One with the id of another that still waits takes its place. */
export interface EntryOrder extends Exit {
    id?: string
    size?: Size
    limit?: number
    stop?: number
    group?: Group
}

export interface ExitOrder extends Exit {
    id?: string
    /** The id of the entry it gets out of. Left out, it is the whole position. */
    entry?: string
    /** Left out, it is all of it. A percentage is one of what the entry bought, whatever is left of that. */
    quantity?: number | { percent: number }
}

/** When one order of a group fills, the others are canceled, or get smaller by as much. */
export interface Group {
    name: string
    onFill: 'cancel' | 'reduce'
}

export interface PlainOrder {
    id?: string
    side: OrderSide
    quantity: number
    limit?: number
    stop?: number
    group?: Group
}

export interface CloseOrder {
    id?: string
    entry?: string
    quantity?: number | { percent: number }
    /** At the close of this bar, not at the next open. */
    now?: boolean
}

export interface Position {
    /** Null when nothing is open. */
    side: Side | null
    quantity: number
    /** Below zero when it is short. */
    size: number
    /** The average price, or `NaN` when nothing is open. */
    price: number
    /** What it makes at the last price, without the commission. */
    profit: number
}

/** What a strategy can do. Everything is an order that fills later, or never. */
export interface Orders {
    /** Gets in. An open position in the other direction is closed by the same order. */
    enter(side: Side, order?: EntryOrder): void
    /** Gets out at a profit, at a loss, or behind the best price, whichever comes first. It waits for its entry. */
    exit(order: ExitOrder): void
    /** Gets out at the market. */
    close(order?: CloseOrder): void
    /** Buys or sells as it says, whatever is open. */
    send(order: PlainOrder): void
    cancel(id: string): void
    cancelAll(): void
}

export interface Fill {
    id: string
    side: OrderSide
    quantity: number
    price: number
    fee: number
    /** The bar in which it filled. */
    time: number
}

export interface Trade {
    side: Side
    quantity: number
    entry: { id: string; time: number; price: number }
    /** Null while it is open. Its profit is then that at the last price. */
    exit: { id: string; time: number; price: number } | null
    gross: number
    fees: number
    net: number
    /** How many bars it was open. */
    bars: number
    /** The most it made and the most it lost while it was open, without the commission. */
    best: number
    worst: number
}

/** An order that was not filled, or not all of it, and why. */
export interface Refusal {
    id: string
    time: number
    reason:
        | 'too many entries'
        | 'not enough money'
        | 'no quantity'
        | 'nothing to exit'
}

export interface EquityPoint {
    time: number
    /** What the account is worth at the close of the bar. */
    equity: number
}

export interface Summary {
    net: number
    netPercent: number
    /** What the winning trades made, and what the losing ones lost, below zero. */
    won: number
    lost: number
    fees: number
    trades: number
    wins: number
    losses: number
    /** From 0 to 1, or null without a trade. */
    winRate: number | null
    /** What was won for each 1 that was lost, or null when nothing was lost. */
    profitFactor: number | null
    averageTrade: number | null
    averageWin: number | null
    averageLoss: number | null
    bestTrade: number | null
    worstTrade: number | null
    /** The most the account fell below its highest, also inside of a bar. */
    maxDrawdown: number
    maxDrawdownPercent: number
    /** What the price itself did in that time, in percent. */
    priceChangePercent: number
    /** In what part of the bars something was open, from 0 to 1. */
    timeInMarket: number
    /** The yearly return of a day for its ups and downs, or null with less than 30 days. */
    sharpe: number | null
}

export interface Result {
    strategy: string
    instrument: Instrument
    settings: Settings
    inputs: Record<string, number | string | boolean>
    from: number
    to: number
    bars: number
    /** Those that are closed, the oldest first. */
    trades: Trade[]
    /** Those still open at the end. */
    open: Trade[]
    fills: Fill[]
    refusals: Refusal[]
    equity: EquityPoint[]
    /** The lines the strategy drew, by their name. */
    plots: Record<string, { time: number; value: number }[]>
    /** True when nothing was left before the last bar. */
    isBroke: boolean
    summary: Summary
}
