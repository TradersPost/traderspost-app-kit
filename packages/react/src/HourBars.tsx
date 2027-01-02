import { wayOf } from '@traderspost/accounts/text'
import { type Results, scaleOf } from '@traderspost/analytics'
import { cityOf, hourText, resultText } from '@traderspost/analytics/text'
import { HINT } from './looks.ts'
import { PartState } from './PartState.tsx'
import { useStore } from './use-store.ts'

/** What was made by the hour of the day the trades were entered, on the clock of the person. */
export function HourBars({
    results,
    className = '',
}: {
    results: Results
    className?: string
}) {
    useStore(results)

    return (
        <section aria-label="By hour" className={className}>
            <PartState
                results={results}
                part={results.summary}
                waiting={<div className="tp-hours" />}
            >
                {({ hourlyPnl, timezone }) => {
                    if (hourlyPnl.length === 0) {
                        return (
                            <p className="tp-result-none tp-hours">
                                No closed trades in this range.
                            </p>
                        )
                    }
                    const nets = new Map(
                        hourlyPnl.map(({ hour, netPnl }) => [
                            hour,
                            Number(netPnl),
                        ]),
                    )
                    const hours = [...nets.keys()]
                    const first = Math.min(...hours)
                    const { zero, sizeOf } = scaleOf([...nets.values()])

                    return (
                        <>
                            <ul
                                className="tp-hours"
                                style={{
                                    ['--tp-zero' as string]: `${100 - zero}%`,
                                }}
                            >
                                {Array.from(
                                    { length: Math.max(...hours) - first + 1 },
                                    (_, index) => first + index,
                                ).map(hour => {
                                    const net = nets.get(hour) ?? null

                                    return (
                                        <li
                                            key={hour}
                                            title={`${hourText(hour)}: ${resultText(net)}`}
                                        >
                                            <span className="tp-hours-plot">
                                                {net !== null && (
                                                    <i
                                                        data-way={wayOf(net)}
                                                        style={{
                                                            height: `${sizeOf(net)}%`,
                                                        }}
                                                    />
                                                )}
                                            </span>
                                            <small aria-hidden="true">
                                                {hourText(hour)}
                                            </small>
                                            <span className={HINT}>
                                                {hourText(hour)}:{' '}
                                                {resultText(net)}
                                            </span>
                                        </li>
                                    )
                                })}
                            </ul>
                            <p className="tp-total-note">
                                By when trades were entered, {cityOf(timezone)}{' '}
                                time.
                            </p>
                        </>
                    )
                }}
            </PartState>
        </section>
    )
}
