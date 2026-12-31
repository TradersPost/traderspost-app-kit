import type { Timeframe } from '@traderspost/accounts'
import type { Commission, Size } from '@traderspost/engine'
import type { Backtest } from '@traderspost/runner'
import { NumberField, SelectField } from './Field.tsx'
import { cx } from './looks.ts'
import { TypedNumber } from './TypedNumber.tsx'
import { useStore } from './use-store.ts'

const TIMEFRAMES: [Timeframe, string][] = [
    ['1m', '1 minute'],
    ['5m', '5 minutes'],
    ['15m', '15 minutes'],
    ['30m', '30 minutes'],
    ['1h', '1 hour'],
    ['4h', '4 hours'],
    ['1d', '1 day'],
    ['1w', '1 week'],
]
const SIZES = [
    ['percentOfEquity', '% of account'],
    ['quantity', 'units'],
    ['cash', 'dollars'],
] as const
/** What each kind starts with, as 100 % is not 100 contracts. */
const FIRST_SIZES: Record<string, Size> = {
    percentOfEquity: { percentOfEquity: 100 },
    quantity: { quantity: 1 },
    cash: { cash: 10_000 },
}
const COMMISSIONS = [
    ['percent', '% of value'],
    ['perUnit', '$ per unit'],
    ['perOrder', '$ per order'],
] as const

/** The only entry of an object that has one. */
const entryOf = (one: Size | Commission): [string, number] =>
    Object.entries(one)[0] ?? ['percent', 0]

/** On which time a strategy is tried, with how much money, and what an order costs. The test runs again at each change. */
export function TestFields({
    test,
    className = '',
}: {
    test: Backtest
    className?: string
}) {
    useStore(test)
    const { plan, settings } = test
    const [sizeKind, size] = entryOf(settings.size)
    const [costKind, cost] = entryOf(settings.commission)
    const day = (name: 'from' | 'to', label: string) => (
        <NumberField
            label={label}
            type="date"
            value={plan[name]}
            min={name === 'to' ? plan.from : undefined}
            max={name === 'from' ? plan.to : undefined}
            onChange={({ target }) => {
                // Empty while it is typed.
                if (target.validity.valid && target.value !== '') {
                    test.change({ [name]: target.value })
                }
            }}
        />
    )

    return (
        <section aria-label="Test" className={cx('tp-test-fields', className)}>
            <SelectField
                label="Bars"
                value={plan.timeframe}
                options={TIMEFRAMES}
                onChange={({ target }) => {
                    const chosen = TIMEFRAMES.find(
                        ([one]) => one === target.value,
                    )
                    if (chosen !== undefined) {
                        test.change({ timeframe: chosen[0] })
                    }
                }}
            />
            <div className="tp-test-pair">
                {day('from', 'From')}
                {day('to', 'To')}
            </div>
            <TypedNumber
                label="Starts with, in dollars"
                value={settings.capital}
                min={1}
                step={1000}
                onValue={capital => test.setSettings({ capital })}
            />
            <div className="tp-test-pair">
                <TypedNumber
                    label="Size"
                    value={size}
                    min={Number.MIN_VALUE}
                    onValue={value =>
                        test.setSettings({
                            size: { [sizeKind]: value } as Size,
                        })
                    }
                />
                <SelectField
                    label="In"
                    value={sizeKind}
                    options={SIZES}
                    onChange={({ target }) => {
                        const first = FIRST_SIZES[target.value]
                        if (first !== undefined) {
                            test.setSettings({ size: first })
                        }
                    }}
                />
            </div>
            <div className="tp-test-pair">
                <TypedNumber
                    label="Commission"
                    value={cost}
                    min={0}
                    step={0.01}
                    onValue={value =>
                        test.setSettings({
                            commission: {
                                ...settings.commission,
                                [costKind]: value,
                            },
                        })
                    }
                />
                <SelectField
                    label="In"
                    value={costKind}
                    options={COMMISSIONS}
                    onChange={({ target }) =>
                        test.setSettings({
                            commission: { [target.value]: 0 },
                        })
                    }
                />
            </div>
            <TypedNumber
                label="Slippage, in price steps"
                value={settings.slippage}
                min={0}
                onValue={slippage => test.setSettings({ slippage })}
            />
        </section>
    )
}
