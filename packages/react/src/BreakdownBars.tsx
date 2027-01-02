import type { Account } from '@traderspost/accounts'
import { plural, wayOf } from '@traderspost/accounts/text'
import { type Group, type Results, scaleOf } from '@traderspost/analytics'
import {
    ASSET_CLASS_NAMES,
    GROUP_NAMES,
    NO_STRATEGY,
    resultText,
} from '@traderspost/analytics/text'
import type { AnalyticsGroupBy } from '@traderspost/sdk'
import { useState } from 'react'
import { Button } from './Button.tsx'
import { Segments } from './Field.tsx'
import { PartState } from './PartState.tsx'
import { Pending } from './Pending.tsx'
import { useStore } from './use-store.ts'

const FEW = 8

/** What each symbol, strategy, account or asset class made, as bars from the middle. A click on one shows only its trades everywhere. */
export function BreakdownBars({
    results,
    accounts = [],
    className = '',
}: {
    results: Results
    /** For their names, and to choose one. */
    accounts?: Account[]
    className?: string
}) {
    useStore(results)
    const { groupBy, breakdown } = results
    const [isAll, setAll] = useState(false)

    return (
        <section aria-label="Breakdown" className={className}>
            <Segments
                label="Broken down by"
                name="group"
                value={groupBy}
                options={Object.entries(GROUP_NAMES)}
                onChoose={next => results.setGroupBy(next as AnalyticsGroupBy)}
            />
            <PartState results={results} part={breakdown} waiting={<Waiting />}>
                {({ groups }) => {
                    if (groups.length === 0) {
                        return (
                            <p className="tp-result-none">
                                No closed trades in this range.
                            </p>
                        )
                    }
                    const { zero, sizeOf } = scaleOf(
                        groups.map(({ netPnl }) => Number(netPnl)),
                    )
                    // The most made and the most lost, as those are what to look at.
                    const shown =
                        isAll || groups.length <= FEW
                            ? groups
                            : [
                                  ...groups.slice(0, FEW / 2),
                                  ...groups.slice(-FEW / 2),
                              ]

                    return (
                        <>
                            <ul
                                className="tp-bars"
                                style={{ ['--tp-zero' as string]: `${zero}%` }}
                            >
                                {shown.map(group => (
                                    <Bar
                                        key={`${group.key} ${group.mode}`}
                                        name={nameOf(group, groupBy, accounts)}
                                        group={group}
                                        size={sizeOf(Number(group.netPnl))}
                                        onChoose={
                                            group.key === null
                                                ? undefined
                                                : () =>
                                                      results.chooseGroup(
                                                          group,
                                                          accounts,
                                                      )
                                        }
                                    />
                                ))}
                            </ul>
                            {groups.length > FEW && (
                                <Button
                                    look="link"
                                    onClick={() => setAll(!isAll)}
                                >
                                    {isAll
                                        ? 'Show the best and the worst'
                                        : `Show all ${groups.length}`}
                                </Button>
                            )}
                        </>
                    )
                }}
            </PartState>
        </section>
    )
}

function nameOf(
    { key, name, mode }: Group,
    groupBy: AnalyticsGroupBy,
    accounts: Account[],
): string {
    if (key === null) {
        return NO_STRATEGY
    }
    if (groupBy === 'asset_class') {
        return key in ASSET_CLASS_NAMES
            ? ASSET_CLASS_NAMES[key as keyof typeof ASSET_CLASS_NAMES]
            : (name ?? key)
    }
    const account = accounts.find(one => one.id === key && one.mode === mode)

    return `${account?.label ?? name ?? key}${mode === 'paper' ? ', paper' : ''}`
}

function Bar({
    name,
    group: { netPnl, tradeCount },
    size,
    onChoose,
}: {
    name: string
    group: Group
    /** Of its bar, in percent. */
    size: number
    onChoose: (() => void) | undefined
}) {
    const net = Number(netPnl)

    return (
        <li>
            {onChoose === undefined ? (
                <span className="tp:block tp:truncate tp:font-[650]">
                    {name}
                </span>
            ) : (
                <Button
                    look="link"
                    className="tp:block tp:truncate tp:text-left tp:font-[650] tp:whitespace-nowrap tp:text-foreground"
                    onClick={onChoose}
                >
                    {name}
                </Button>
            )}
            <small>{plural(tradeCount, 'trade')}</small>
            <span className="tp-bars-plot" aria-hidden="true">
                <i data-way={wayOf(net)} style={{ width: `${size}%` }} />
            </span>
            <strong data-way={wayOf(net)}>{resultText(netPnl)}</strong>
        </li>
    )
}

const Waiting = () => (
    <ul className="tp-bars">
        {['a', 'b', 'c', 'd'].map(key => (
            <li key={key}>
                <Pending width="9ch" />
                <small>
                    <Pending width="6ch" />
                </small>
                <span className="tp-bars-plot" />
                <strong>
                    <Pending width="7ch" />
                </strong>
            </li>
        ))}
    </ul>
)
