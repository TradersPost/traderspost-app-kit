import { profitText, statusOf, wayOf } from '@traderspost/accounts/text'
import type { Order } from '@traderspost/sdk'
import { cn } from 'cn'
import { DOT, WAY } from './looks.ts'

/** What something made or lost, in its color. */
export const Profit = ({
    amount,
    className = '',
}: {
    amount: number | null
    className?: string
}) => (
    <span className={cn(WAY, className)} data-way={wayOf(amount)}>
        {profitText(amount)}
    </span>
)

/** How an order stands, with a dot in its color. */
export function Status({ order }: { order: Order }) {
    const [name, state] = statusOf(order)

    return (
        <span
            data-state={state}
            className={cn(
                DOT,
                'tp:whitespace-nowrap tp:data-[state=down]:before:bg-down tp:data-[state=on]:before:bg-link tp:data-[state=up]:before:bg-up',
            )}
        >
            {name}
        </span>
    )
}
