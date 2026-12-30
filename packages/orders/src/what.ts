// What can be sent to a broker, and what comes back, as facts. `text.ts` says them in English.

import type { HeldPosition, OrderChange } from '@traderspost/accounts'
import type { CreateOrderInput, Order } from '@traderspost/sdk'

/** An order, and which exit of a position or of another order it is. */
export interface ShownOrder {
    order: Order
    exit: 'profit' | 'loss' | null
}

/** A position, with its price and its profit when it was asked. */
export interface ShownPosition {
    position: HeldPosition
    price: number | null
    profit: number | null
}

/** One thing to do in an account. */
export type What =
    | {
          kind: 'order'
          body: CreateOrderInput
          /** What the order makes at a price, or null when that is not known. */
          worth?: ((price: number) => number | null) | undefined
      }
    /** Closes a part of a position with a market order. `left` stays open, and the `exits` are for more than that. */
    | {
          kind: 'reduce'
          body: CreateOrderInput
          position: HeldPosition
          left: string
          exits: Order[]
      }
    /** Closes a position and opens the same the other way. The `exits` stay open and would add to that. */
    | {
          kind: 'reverse'
          body: CreateOrderInput
          position: HeldPosition
          exits: Order[]
      }
    | ({ kind: 'change'; change: OrderChange } & ShownOrder)
    | ({ kind: 'cancel' } & ShownOrder)
    | { kind: 'cancelAll'; orders: ShownOrder[] }
    /** The `exits` are canceled first unless the person chose not to: some brokers keep the position for them, and at others they would open a new one. */
    | ({ kind: 'close'; exits: Order[] } & ShownPosition)
    | { kind: 'closeAll'; positions: ShownPosition[]; exits: Order[] }

/** What the broker said would happen. */
export interface Found {
    /** The same thing, with the orders or positions it is about by now. */
    what: What
    /** The order as it would be sent, or null when the broker did not say. */
    order: Order | null
    estimated: { price: string | null; notional: string | null } | null
    warnings: string[]
    /** Why it cannot be sent. */
    blocked: string[]
}

/** One of several that something was asked for: orders that go together, or a symbol. */
export interface Named {
    name: string
    orders: Order[]
}

/** What happened. */
export interface Sent {
    /** The order the broker took, or null when it is about others. */
    order: Order | null
    /** How many orders were canceled, or positions closed. */
    count: number
    warnings: string[]
    /** Of several, those that did not go through. */
    failed: (Named & { message: string; mayHaveBeenSent: boolean })[]
    /** Those nobody knows about: they may have gone through. */
    unknown: Named[]
    notTried: Named[]
    /** Whether it stopped before the end. */
    isStopped: boolean
}

/** Whether all of it went through. */
export const isWhole = ({ failed, unknown, notTried, isStopped }: Sent) =>
    !isStopped && failed.length + unknown.length + notTried.length === 0
