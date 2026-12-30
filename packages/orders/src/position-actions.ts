import type {
    AccountBook,
    Capabilities,
    HeldPosition,
} from '@traderspost/accounts'
import type { BrokerCapabilities, Order } from '@traderspost/sdk'
import { floorText } from './rules.ts'
import type { Trader } from './trader.ts'

/**
 * Why an action is not there right now:
 * - `one`: a quantity that cannot be split
 * - `locked`: new entries are locked for the account
 * - `no-stop`, `many-stops`: the position has no stop loss, or more than one
 * - `no-price`: its price is not known yet
 * - `not-past`: the price is not past the average price
 * - `there`: the stop loss is there already, or better
 * - `fixed`: the broker does not take changes to the order now
 */
export type NotNow =
    | 'one'
    | 'locked'
    | 'no-stop'
    | 'many-stops'
    | 'no-price'
    | 'not-past'
    | 'there'
    | 'fixed'

export interface PositionAction {
    kind: 'half' | 'reverse' | 'breakeven'
    position: HeldPosition
    /** Null when it can be done. */
    why: NotNow | null
    /** Asks the person first, as everything does. */
    run: () => void
}

interface PositionActionsOptions {
    book: AccountBook
    trader: Trader
    capabilities: Capabilities
    /** The step the prices of an order go in. A broker refuses a price between two of them. */
    minMoveOf: (order: Order) => number
}

/** The quick actions of a position, as far as its broker takes them. */
export class PositionActions {
    #on: PositionActionsOptions

    constructor(options: PositionActionsOptions) {
        this.#on = options
    }

    of(position: HeldPosition): PositionAction[] {
        const { book, capabilities } = this.#on
        const { account } = book
        const can = capabilities.known(account, position.assetClass)
        if (!account.enabled || !account.canTrade || can === null) {
            return []
        }
        const hasMarket = can.supportedOrderTypes.includes('market')
        const isNetted = can.nettingAssetClasses.includes(position.assetClass)

        return [
            ...(hasMarket ? [this.#half(position, can)] : []),
            // Elsewhere the broker refuses one order that goes through flat, and two could leave the account in between.
            ...(hasMarket && isNetted ? [this.#reverse(position)] : []),
            ...(can.supportedModifyFields.includes('stop_price')
                ? [this.#breakeven(position)]
                : []),
        ]
    }

    #half(position: HeldPosition, can: BrokerCapabilities): PositionAction {
        const held = Number(position.quantity)
        const isInParts = can.supportsFractional && !Number.isInteger(held)
        const quantity = floorText(
            held / 2,
            position.assetClass === 'crypto' || isInParts
                ? Math.min(can.fractionalMaxDecimals, 8)
                : 0,
        )

        return {
            kind: 'half',
            position,
            why: Number(quantity) === 0 ? 'one' : null,
            run: () => this.#on.trader.reduce(position, quantity),
        }
    }

    #reverse(position: HeldPosition): PositionAction {
        const { book, trader } = this.#on

        return {
            kind: 'reverse',
            position,
            why: book.account.isLocked ? 'locked' : null,
            run: () => trader.reverse(position),
        }
    }

    /** The stop loss of the position goes to its average price, on the side that loses nothing. */
    #breakeven(position: HeldPosition): PositionAction {
        const { book, trader } = this.#on
        const stops = book
            .exitsOf(position)
            .filter(({ type }) => ['stop', 'stop_limit'].includes(type))
        const [stop] = stops
        if (stop === undefined || stops.length > 1) {
            return {
                kind: 'breakeven',
                position,
                why: stop === undefined ? 'no-stop' : 'many-stops',
                run: () => {},
            }
        }
        const target = this.#breakevenPrice(position, stop)
        // Its limit keeps its distance, or the order could not fill.
        const limit =
            stop.type === 'stop_limit'
                ? {
                      limitPrice: priceIn(
                          target +
                              Number(stop.limitPrice) -
                              Number(stop.stopPrice),
                      ),
                  }
                : {}

        return {
            kind: 'breakeven',
            position,
            why: this.#whyNotAt(target, position, stop),
            run: () =>
                trader.modify(stop, { stopPrice: priceIn(target), ...limit }),
        }
    }

    #breakevenPrice(position: HeldPosition, stop: Order): number {
        const step = this.#on.minMoveOf(stop)
        const entry = Number(position.averageEntryPrice)
        // A hair is given, so that a price on a step counts as on it.
        const steps =
            position.side === 'long'
                ? Math.ceil(entry / step - 1e-6)
                : Math.floor(entry / step + 1e-6)

        return Number(priceIn(steps * step))
    }

    #whyNotAt(
        target: number,
        position: HeldPosition,
        stop: Order,
    ): NotNow | null {
        const { book, capabilities } = this.#on
        const editable = capabilities.editable(book.account, stop)
        const price = book.priceOf(position)
        const isBetter = (one: number, other: number) =>
            position.side === 'long' ? one > other : one < other
        if (position.averageEntryPrice == null || price === null) {
            return 'no-price'
        }
        if (!isBetter(price, target)) {
            return 'not-past'
        }
        if (!isBetter(target, Number(stop.stopPrice))) {
            return 'there'
        }

        return !editable.includes('stopPrice') ||
            (stop.type === 'stop_limit' && !editable.includes('limitPrice'))
            ? 'fixed'
            : null
    }
}

/** Without what a sum of numbers adds at the end, as in 0.30000000000000004. */
const priceIn = (price: number): string => String(Number(price.toFixed(10)))
