import type { Account } from '@traderspost/accounts'
import type { Filters, Range, Results } from '@traderspost/analytics'
import {
    ASSET_CLASS_NAMES,
    filterTexts,
    RANGE_NAMES,
    rangeText,
} from '@traderspost/analytics/text'
import type {
    AnalyticsAssetClass,
    DateRange,
    OrderSide,
} from '@traderspost/sdk'
import { Input } from '@traderspost/ui/input'
import { cn } from 'cn'
import { XIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from './Button.tsx'
import { Choice as Plain } from './Field.tsx'
import { HINT, TOUCH } from './looks.ts'
import { useStore } from './use-store.ts'

const RANGES = Object.entries(RANGE_NAMES)
const CUSTOM = 'custom'
const ALL = ''

/** Whose results, of when and of what. A filter that is on is shown below with an × to take it off, also one that was chosen in a chart. */
export function ResultFilters({
    results,
    accounts,
    className = '',
}: {
    results: Results
    accounts: Account[]
    className?: string
}) {
    useStore(results)
    const { filters } = results
    const { range, account, assetClass, side } = filters
    const [isCustom, setCustom] = useState(typeof range !== 'string')
    const choose = (next: Partial<Filters>) => results.choose(next)
    const chips = filterTexts(filters)

    return (
        <div className={cn('tp-result-filters', className)}>
            <div className="tp-result-fields">
                <Choice
                    label="Range"
                    value={isCustom ? CUSTOM : String(range)}
                    options={[...RANGES, [CUSTOM, 'Dates of your own']]}
                    onChoose={next => {
                        setCustom(next === CUSTOM)
                        if (next !== CUSTOM) {
                            choose({ range: next as DateRange })
                        }
                    }}
                />
                {isCustom && (
                    <Dates
                        range={range}
                        onChoose={next => choose({ range: next })}
                    />
                )}
                <Choice
                    label="Account"
                    value={account?.key ?? ALL}
                    options={[
                        [ALL, 'All accounts'],
                        ...accounts.map(
                            ({ key, label, mode }) =>
                                [
                                    key,
                                    mode === 'paper'
                                        ? `${label}, paper`
                                        : label,
                                ] as const,
                        ),
                    ]}
                    onChoose={key =>
                        choose({
                            account:
                                accounts.find(one => one.key === key) ?? null,
                        })
                    }
                />
                <Choice
                    label="Asset class"
                    value={assetClass ?? ALL}
                    options={[
                        [ALL, 'All asset classes'],
                        ...Object.entries(ASSET_CLASS_NAMES),
                    ]}
                    onChoose={next =>
                        choose({
                            assetClass:
                                next === ALL
                                    ? null
                                    : (next as AnalyticsAssetClass),
                        })
                    }
                />
                <Choice
                    label="Side"
                    value={side ?? ALL}
                    options={[
                        [ALL, 'Long and short'],
                        ['buy', 'Long'],
                        ['sell', 'Short'],
                    ]}
                    onChoose={next =>
                        choose({
                            side: next === ALL ? null : (next as OrderSide),
                        })
                    }
                />
            </div>
            {chips.length > 0 && (
                <ul className="tp-result-chips" aria-label="Filters">
                    {chips.map(({ text, off }) => (
                        <li key={text}>
                            <Button
                                size="small"
                                className="tp:rounded-full tp:border-link tp:font-normal"
                                aria-label={`Remove the filter ${text}`}
                                onClick={() => choose(off)}
                            >
                                {text}
                                <XIcon className="tp:text-muted-foreground" />
                            </Button>
                        </li>
                    ))}
                </ul>
            )}
            <p className={HINT} aria-live="polite">
                {rangeText(range)}
            </p>
        </div>
    )
}

const Choice = ({
    label,
    onChoose,
    ...choice
}: {
    label: string
    value: string
    options: readonly (readonly [value: string, text: string])[]
    onChoose: (value: string) => void
}) => (
    <Plain
        aria-label={label}
        className="tp:w-full tp:max-phone:[&>select]:h-9"
        onChange={({ target }) => onChoose(target.value)}
        {...choice}
    />
)

/** Two days. Nothing is asked for until both are there and in order. */
function Dates({
    range,
    onChoose,
}: {
    range: Range
    onChoose: (range: Range) => void
}) {
    const [days, setDays] = useState(
        typeof range === 'string' ? { from: '', to: '' } : range,
    )
    const set = (change: Partial<typeof days>) => {
        const next = { ...days, ...change }
        setDays(next)
        if (next.from !== '' && next.to !== '' && next.from <= next.to) {
            onChoose(next)
        }
    }

    return (
        <>
            <Input
                type="date"
                aria-label="From"
                className={TOUCH}
                value={days.from}
                max={days.to || undefined}
                onChange={({ target }) => set({ from: target.value })}
            />
            <Input
                type="date"
                aria-label="To"
                className={TOUCH}
                value={days.to}
                min={days.from || undefined}
                onChange={({ target }) => set({ to: target.value })}
            />
        </>
    )
}
