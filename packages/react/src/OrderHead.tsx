import type { HeldPosition } from '@traderspost/accounts'
import {
    amountText,
    capitalized,
    sizeOf,
    wayOfSide,
} from '@traderspost/accounts/text'
import type { Order } from '@traderspost/sdk'

/** The side of an order or a position, in its color. */
export const SideBadge = ({ side }: { side: string }) => (
    <span className="tp-side" data-side={wayOfSide(side)}>
        {capitalized(side)}
    </span>
)

/** An order or a position by its side, size and symbol. */
export const OrderHead = ({ one }: { one: Order | HeldPosition }) => (
    <>
        <SideBadge side={one.side} />{' '}
        {'notional' in one
            ? sizeOf(one)
            : amountText(Math.abs(Number(one.quantity)))}{' '}
        {one.symbol}
    </>
)
