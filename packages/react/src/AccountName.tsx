import type { Account } from '@traderspost/accounts'
import { listOf, plural } from '@traderspost/accounts/text'
import { BrokerLogo } from './BrokerLogo.tsx'

const LINE = 'tp:inline-flex tp:items-center tp:gap-2'

/** An account in a table, with the logo of its broker. */
export const AccountName = ({
    account: { broker, label },
}: {
    account: Account
}) => (
    <span className={LINE}>
        <BrokerLogo name={broker} />
        {label}
    </span>
)

/** Several accounts in the room of one: their logos over each other, and how many there are. */
export const AccountNames = ({ accounts }: { accounts: Account[] }) => (
    <span className={LINE} title={listOf(accounts.map(({ label }) => label))}>
        <span className="tp:inline-flex tp:*:not-first:-ml-1.5 tp:*:outline-2 tp:*:outline-solid tp:*:outline-surface">
            {[...new Set(accounts.map(({ broker }) => broker))].map(broker => (
                <BrokerLogo key={broker} name={broker} />
            ))}
        </span>
        {plural(accounts.length, 'account')}
    </span>
)
