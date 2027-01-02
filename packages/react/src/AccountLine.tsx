import type { Account } from '@traderspost/accounts'
import { Badge } from '@traderspost/ui/badge'
import { BrokerLogo } from './BrokerLogo.tsx'

const MODE_NAMES: Record<string, string> = { live: 'Live', paper: 'Paper' }

/** The account something is done in, and whether that is with real money. */
export const AccountLine = ({
    account: { label, mode, broker },
}: {
    account: Account
}) => (
    <div className="tp-account-line">
        <BrokerLogo name={broker} />
        <span>{label}</span>
        <Badge
            variant="secondary"
            className={
                mode === 'live' ? 'tp:bg-wait tp:font-bold tp:text-black' : ''
            }
        >
            {MODE_NAMES[mode] ?? mode}
        </Badge>
    </div>
)
