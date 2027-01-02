import type { HeldPosition } from '@traderspost/accounts'
import {
    amountText,
    capitalized,
    sizeOf,
    wayOfSide,
} from '@traderspost/accounts/text'
import type { Order } from '@traderspost/sdk'
import { Badge } from '@traderspost/ui/badge'

/** The side of an order or a position, in its color. */
export const SideBadge = ({ side }: { side: string }) => (
    <Badge
        data-side={wayOfSide(side)}
        className="tp:mr-2 tp:rounded-md tp:align-middle tp:font-bold tp:tracking-normal tp:text-white tp:data-[side=down]:bg-sell tp:data-[side=up]:bg-buy"
    >
        {capitalized(side)}
    </Badge>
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
