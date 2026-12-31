import type { Rules, Settings } from '@traderspost/engine'
import { type Backtest, finerOf } from '@traderspost/runner'
import { useState } from 'react'
import { Check, NumberField, SelectField } from './Field.tsx'
import { cx } from './looks.ts'
import { TypedNumber } from './TypedNumber.tsx'
import { useStore } from './use-store.ts'

const SIDES = [
    ['both', 'Long and short'],
    ['long', 'Only long'],
    ['short', 'Only short'],
] as const

const percentOf = (loss: Rules['drawdown']) =>
    loss !== undefined && 'percent' in loss ? loss.percent : 0

/** How exactly a test fills, what it costs to hold a position, and what the account may do whatever the strategy wants. Zero is no limit. */
export function RuleFields({
    test,
    className = '',
}: {
    test: Backtest
    className?: string
}) {
    useStore(test)
    const { plan, settings } = test
    const { rules, holding } = settings
    /** What is undefined is no rule. */
    const setRules = (
        change: { [Name in keyof Rules]: Rules[Name] | undefined },
    ) =>
        test.setSettings({
            rules: Object.fromEntries(
                Object.entries({ ...rules, ...change }).filter(
                    ([, value]) => value !== undefined,
                ),
            ) as Settings['rules'],
        })
    const limit = (value: number) => (value === 0 ? undefined : value)

    return (
        <section aria-label="Rules" className={cx('tp-test-fields', className)}>
            <p>With 0 there is no limit. The hours are those of New York.</p>
            {finerOf(plan) !== null && (
                <Check
                    label="Use smaller bars to see what filled first"
                    checked={plan.isFine === true}
                    onChange={({ target }) =>
                        test.change({ isFine: target.checked })
                    }
                />
            )}
            <SelectField
                label="Trades"
                value={rules.sides ?? 'both'}
                options={SIDES}
                onChange={({ target: { value } }) =>
                    setRules({
                        sides:
                            value === 'long' || value === 'short'
                                ? value
                                : undefined,
                    })
                }
            />
            <div className="tp-test-pair">
                <TypedNumber
                    label="Ends at a drawdown of %"
                    value={percentOf(rules.drawdown)}
                    min={0}
                    max={100}
                    onValue={percent =>
                        setRules({
                            drawdown: percent === 0 ? undefined : { percent },
                        })
                    }
                />
                <TypedNumber
                    label="Loss a day at most, %"
                    value={percentOf(rules.dayLoss)}
                    min={0}
                    max={100}
                    onValue={percent =>
                        setRules({
                            dayLoss: percent === 0 ? undefined : { percent },
                        })
                    }
                />
            </div>
            <div className="tp-test-pair">
                <TypedNumber
                    label="Orders a day at most"
                    value={rules.ordersADay ?? 0}
                    min={0}
                    onValue={value => setRules({ ordersADay: limit(value) })}
                />
                <TypedNumber
                    label="Units open at most"
                    value={rules.quantity ?? 0}
                    min={0}
                    onValue={value => setRules({ quantity: limit(value) })}
                />
            </div>
            <Hours hours={rules.hours} onHours={hours => setRules({ hours })} />
            <div className="tp-test-pair">
                <TypedNumber
                    label="Selling short, % a year"
                    value={holding.short}
                    min={0}
                    step={0.5}
                    onValue={short =>
                        test.setSettings({ holding: { ...holding, short } })
                    }
                />
                <TypedNumber
                    label="Borrowed money, % a year"
                    value={holding.margin}
                    min={0}
                    step={0.5}
                    onValue={margin =>
                        test.setSettings({ holding: { ...holding, margin } })
                    }
                />
            </div>
            <TypedNumber
                label="Price steps past a limit until it fills"
                value={settings.beyond}
                min={0}
                onValue={beyond => test.setSettings({ beyond })}
            />
        </section>
    )
}

/** They count once both are there. */
function Hours({
    hours,
    onHours,
}: {
    hours: Rules['hours']
    onHours: (hours: Rules['hours']) => void
}) {
    const [typed, setTyped] = useState({
        from: hours?.from ?? '',
        to: hours?.to ?? '',
    })
    const set = (change: Partial<typeof typed>) => {
        const next = { ...typed, ...change }
        setTyped(next)
        const isWhole = next.from !== '' && next.from < next.to
        if (isWhole || hours !== undefined) {
            onHours(isWhole ? next : undefined)
        }
    }

    return (
        <div className="tp-test-pair">
            <NumberField
                label="Trades from"
                type="time"
                value={typed.from}
                onChange={({ target }) => set({ from: target.value })}
            />
            <NumberField
                label="Out at"
                type="time"
                value={typed.to}
                onChange={({ target }) => set({ to: target.value })}
            />
        </div>
    )
}
