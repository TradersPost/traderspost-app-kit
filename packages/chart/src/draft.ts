import type { OrderSide, TickerAssetClass } from '@traderspost/sdk'

/** The prices of an order that is being written, by the name of their field. */
export type DraftPrice = 'stop' | 'limit' | 'profit' | 'loss'

/** An order that is being written, as far as the chart draws it. */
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

/** A place of the page, in pixels. */
export interface Place {
    x: number
    y: number
}
