import {
    type AccountBook,
    type Instrument,
    isSameInstrument,
} from '@traderspost/accounts'
import {
    amountText,
    capitalized,
    priceOrNone,
    profitText,
    signedText,
    wayOf,
    wayOfSide,
} from '@traderspost/accounts/text'
import { cn } from 'cn'
import { Button } from './Button.tsx'
import { HINT, WAY } from './looks.ts'
import { Pending } from './Pending.tsx'
import { useStore } from './use-store.ts'

const LARGE =
    'tp:m-0 tp:h-9.5 tp:text-[28px]/[38px] tp:font-[750] tp:tracking-[-0.03em] tp:whitespace-nowrap tp:max-wide:h-8 tp:max-wide:text-[24px]/[32px]'
const LINE = 'tp:col-span-full tp:m-0 tp:text-muted-foreground'

/** What is held of one symbol and what it makes, large enough to see while looking at a chart. */
export function PositionCard({
    book,
    instrument,
    className = '',
}: {
    book: AccountBook
    instrument: Instrument
    className?: string
}) {
    useStore(book, 100)
    const { symbol } = instrument
    const position = [...book.positions.values()].find(one =>
        isSameInstrument(one, instrument),
    )
    const isLoading = book.read === 'loading' && book.hasAccount
    // Then nothing is known of the account: that is not the same as holding nothing.
    const isUnknown = book.read === 'failed' && position === undefined
    const profit = position === undefined ? null : book.profitOf(position)
    const { now, state } = book.balance
    const isReading = now === null && state === 'loading' && book.hasAccount
    const sum = (name: string, amount: string, way = '') => (
        <div className="tp:flex tp:gap-2">
            <dt className="tp:text-muted-foreground">{name}</dt>
            <dd className={cn(WAY, 'tp:m-0 tp:font-semibold')} data-way={way}>
                {isReading ? <Pending width="7ch" /> : amount}
            </dd>
        </div>
    )

    return (
        <div
            className={cn(
                'tp:grid tp:grid-cols-[1fr_auto] tp:items-start tp:gap-x-3 tp:gap-y-0.5 tp:tabular-nums',
                className,
            )}
        >
            <h2 className={HINT}>Position</h2>
            <p
                className={cn(LARGE, WAY)}
                data-way={
                    position === undefined ? '' : wayOfSide(position.side)
                }
            >
                {isLoading ? (
                    <Pending width="5ch" />
                ) : isUnknown ? (
                    'Not known'
                ) : position === undefined ? (
                    'Flat'
                ) : (
                    `${capitalized(position.side)} ${amountText(position.quantity)}`
                )}
            </p>
            <p
                className={cn(LARGE, WAY, 'tp:text-right')}
                data-way={wayOf(profit)}
            >
                <span className={HINT}>Open profit </span>
                {position === undefined ? '' : profitText(profit)}
            </p>
            {isUnknown ? (
                <p className={LINE} role="alert">
                    Your account could not be read.{' '}
                    <Button look="link" onClick={() => book.load()}>
                        Try again
                    </Button>
                </p>
            ) : (
                <p className={LINE}>
                    {position === undefined
                        ? `Nothing in ${symbol}`
                        : `${symbol} at ${priceOrNone(position.averageEntryPrice)}`}
                </p>
            )}
            <dl className="tp:col-span-full tp:mx-0 tp:mt-2 tp:mb-0 tp:flex tp:gap-6 tp:max-wide:mt-0.5">
                {sum(
                    'Equity',
                    now === null ? 'Not known' : signedText(now.value),
                )}
                {sum(
                    'Today',
                    now === null || now.day === null
                        ? 'Not known'
                        : profitText(now.day),
                    wayOf(now?.day),
                )}
            </dl>
        </div>
    )
}
