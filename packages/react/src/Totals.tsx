import type {
    Account,
    AccountBook,
    Portfolio,
    Total,
} from '@traderspost/accounts'
import {
    amountIn,
    listOf,
    profitIn,
    signedPercent,
    wayOf,
} from '@traderspost/accounts/text'
import type { ReactNode } from 'react'
import { Pending } from './Pending.tsx'

/** Whether a balance is still on its way. A sum that grows with every account that is read would look like a profit. */
export const isLoading = (books: AccountBook[]): boolean =>
    books.some(({ balance }) => balance.state === 'loading')

/** What accounts are worth together, one sum for each currency. It says which account is not in a sum. */
export function Totals({
    portfolio,
    books,
    none = 'No balance is known.',
    beside,
}: {
    portfolio: Portfolio
    /** Those to add up. Paper is no money: give the books of one mode. */
    books: AccountBook[]
    /** Said when no balance is known. */
    none?: ReactNode
    /** Drawn next to a sum, as a line of how it moved. */
    beside?: (total: Total) => ReactNode
}) {
    if (isLoading(books)) {
        return (
            <div className="tp-total" aria-busy>
                <div>
                    <p className="tp-total-value">
                        <Pending width="8ch" />
                    </p>
                    <p>
                        <Pending width="24ch" />
                    </p>
                </div>
            </div>
        )
    }
    const totals = portfolio.totals(books)
    if (totals.length === 0) {
        return <p className="tp-total-note">{none}</p>
    }
    const missing = books.filter(({ balance }) => balance.now === null)

    return (
        <>
            {totals.map(total => (
                <div key={total.currency} className="tp-total">
                    <Sum total={total} />
                    {beside?.(total)}
                </div>
            ))}
            {missing.length > 0 && (
                <p className="tp-total-note">
                    Not in this total:{' '}
                    {namesOf(missing.map(({ account }) => account))}.
                </p>
            )}
        </>
    )
}

const namesOf = (accounts: Account[]) =>
    listOf(accounts.map(({ label }) => label))

const Sum = ({
    total: { value, currency, day, dayPercent, open, dayWithout, openWithout },
}: {
    total: Total
}) => (
    <div>
        <p className="tp-total-value">{amountIn(value, currency)}</p>
        <dl>
            <div>
                <dt>Today</dt>
                <dd data-way={wayOf(day)}>
                    {profitIn(day, currency)}{' '}
                    <small>{signedPercent(dayPercent)}</small>
                </dd>
            </div>
            <div>
                <dt>Open profit</dt>
                <dd data-way={wayOf(open)}>{profitIn(open, currency)}</dd>
            </div>
        </dl>
        {day !== null && dayWithout.length > 0 && (
            <p className="tp-total-note">
                Today is without {namesOf(dayWithout)}.
            </p>
        )}
        {open !== null && openWithout.length > 0 && (
            <p className="tp-total-note">
                Open profit is without {namesOf(openWithout)}.
            </p>
        )}
    </div>
)
