import type { AccountBook } from '@traderspost/accounts'
import { BALANCE_NAMES, balanceFacts, wayOf } from '@traderspost/accounts/text'
import { cn } from 'cn'
import { Button } from './Button.tsx'
import { WAY } from './looks.ts'
import { Pending } from './Pending.tsx'
import { useStore } from './use-store.ts'

const DRAW_MS = 50
const NOTE = 'tp:m-0 tp:whitespace-nowrap tp:text-muted-foreground'

/** What the account is worth, in one line. It has what its broker reports. */
export function BalanceStrip({
    book,
    className = '',
}: {
    book: AccountBook
    className?: string
}) {
    useStore(book, DRAW_MS)
    const { balance } = book
    const { state, now } = balance
    const figures =
        now === null
            ? BALANCE_NAMES.map(name => ({ name, value: null, profit: null }))
            : balanceFacts(now)
    const isLost = now === null && state === 'failed'

    return (
        <div
            className={cn(
                'tp:box-border tp:flex tp:min-h-12.5 tp:items-center tp:gap-3 tp:overflow-x-auto tp:px-3 tp:py-1.5 tp:[scrollbar-width:none]',
                className,
            )}
        >
            {state === 'unreported' || isLost ? (
                <p className={NOTE}>
                    {isLost
                        ? 'The balances could not be read'
                        : 'This broker does not report balances'}
                </p>
            ) : (
                <dl
                    aria-busy={now === null}
                    className="tp:m-0 tp:flex tp:gap-7 tp:whitespace-nowrap tp:tabular-nums"
                >
                    {figures.map(({ name, value, profit }) => (
                        <div key={name}>
                            <dt className="tp:text-[12px] tp:text-muted-foreground">
                                {name}
                            </dt>
                            <dd
                                className={cn(WAY, 'tp:m-0 tp:font-semibold')}
                                data-way={wayOf(profit)}
                            >
                                {value ?? <Pending width="9ch" />}
                            </dd>
                        </div>
                    ))}
                </dl>
            )}
            {state === 'failed' && (
                <>
                    {now !== null && <p className={NOTE}>Not up to date</p>}
                    <Button look="link" onClick={() => balance.load()}>
                        Try again
                    </Button>
                </>
            )}
        </div>
    )
}
