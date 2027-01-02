import type { Account } from '@traderspost/accounts'
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectSeparator,
    SelectTrigger,
} from '@traderspost/ui/select'
import { ExternalLinkIcon, PlusIcon } from 'lucide-react'
import { BrokerLogo } from './BrokerLogo.tsx'
import { CONNECT_PAGE } from './brokers.ts'
import { TOUCH } from './looks.ts'

const MODES = [
    ['live', 'Live accounts'],
    ['paper', 'Paper accounts'],
] as const
/** What is chosen to connect another broker. No account has it as its key. */
const CONNECT = ' connect'
const ITEM = 'tp:py-2 tp:max-phone:py-2.5'

/** The menu of the accounts, each with the logo of its broker. It works as a `<select>` does, which can show no pictures. */
export function AccountMenu({
    accounts,
    chosen,
    onChoose,
    name = 'Account',
}: {
    accounts: Account[]
    /** Null for a menu that adds an account: it shows its name in place of one. */
    chosen: Account | null
    onChoose: (account: Account) => void
    /** What the menu is called. */
    name?: string
}) {
    const choose = (key: string | null) => {
        if (key === CONNECT) {
            window.open(CONNECT_PAGE, '_blank', 'noreferrer')

            return
        }
        const account = accounts.find(one => one.key === key)
        if (account !== undefined && account !== chosen) {
            onChoose(account)
        }
    }

    return (
        <Select
            value={chosen?.key ?? null}
            // What a typed letter goes to.
            items={Object.fromEntries(
                accounts.map(({ key, label }) => [key, label]),
            )}
            onValueChange={choose}
        >
            <SelectTrigger
                aria-label={name}
                className={`tp-account tp:min-w-0 tp:font-semibold tp:data-placeholder:text-foreground ${TOUCH}`}
            >
                {chosen === null ? (
                    <PlusIcon className="tp:text-link" />
                ) : (
                    <BrokerLogo name={chosen.broker} />
                )}
                <span className="tp:min-w-0 tp:flex-1 tp:truncate tp:text-left">
                    {chosen?.label ?? name}
                </span>
            </SelectTrigger>
            <SelectContent
                align="start"
                alignItemWithTrigger={false}
                className="tp:w-auto tp:max-w-(--available-width) tp:min-w-[max(var(--anchor-width),260px)]"
            >
                {MODES.map(([mode, title]) => {
                    const rows = accounts.filter(one => one.mode === mode)

                    return (
                        rows.length > 0 && (
                            <SelectGroup key={mode}>
                                <SelectLabel>{title}</SelectLabel>
                                {rows.map(({ key, label, broker }) => (
                                    <SelectItem
                                        key={key}
                                        value={key}
                                        className={ITEM}
                                    >
                                        <BrokerLogo name={broker} />
                                        {label}
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        )
                    )
                })}
                <SelectSeparator />
                <SelectGroup>
                    <SelectItem value={CONNECT} className={ITEM}>
                        <ExternalLinkIcon className="tp:mx-0.5 tp:self-center" />
                        Connect another broker
                    </SelectItem>
                </SelectGroup>
            </SelectContent>
        </Select>
    )
}
