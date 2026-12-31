import { plural, wayOf } from '@traderspost/accounts/text'
import {
    type Day,
    monthOf,
    type Results,
    shiftMonth,
} from '@traderspost/analytics'
import {
    dayText,
    monthText,
    resultText,
    shortResult,
} from '@traderspost/analytics/text'
import { Button } from './Button.tsx'
import { HINT } from './looks.ts'
import { PartState } from './PartState.tsx'
import { useStore } from './use-store.ts'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** A month with what each day and week made. The stronger the color of a day, the more it was. A click on one shows its trades in `ResultsTable`. */
export function PnlCalendar({
    results,
    className = '',
}: {
    results: Results
    className?: string
}) {
    useStore(results)
    const { month, calendar } = results
    const move = (by: number) => results.setMonth(shiftMonth(month, by))
    // A month that is read has the shape of one without trades.
    const { weeks, net, won, lost } = monthOf(
        month,
        calendar.now?.periods ?? [],
    )
    const most = Math.max(
        1,
        ...weeks.flatMap(({ days }) =>
            days.map(day => Math.abs(Number(day?.result?.netPnl ?? 0))),
        ),
    )

    return (
        <section aria-label="Calendar" className={className}>
            <header className="tp-month-head">
                <h3 aria-live="polite">{monthText(month)}</h3>
                <Button
                    size="small"
                    aria-label="The month before"
                    onClick={() => move(-1)}
                >
                    ‹
                </Button>
                <Button
                    size="small"
                    aria-label="The month after"
                    onClick={() => move(1)}
                >
                    ›
                </Button>
                {net !== null && (
                    <p>
                        <strong data-way={wayOf(net)}>{resultText(net)}</strong>{' '}
                        {plural(won, 'day')} up, {lost} down
                    </p>
                )}
            </header>
            <PartState
                results={results}
                // Drawn from what is there, also when that is nothing yet.
                part={{ ...calendar, now: weeks }}
                waiting={null}
            >
                {rows => (
                    <table className="tp-month">
                        <thead>
                            <tr>
                                {DAYS.map(day => (
                                    <th key={day} scope="col">
                                        {day}
                                    </th>
                                ))}
                                <th scope="col">Week</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map(({ days, net: sum, trades }, index) => (
                                // biome-ignore lint/suspicious/noArrayIndexKey: a week is where it is in the month.
                                <tr key={index}>
                                    {days.map((day, place) => (
                                        // biome-ignore lint/suspicious/noArrayIndexKey: as is a day in the week.
                                        <td key={place}>
                                            {day !== null && (
                                                <OneDay
                                                    day={day}
                                                    most={most}
                                                    isChosen={
                                                        day.date === results.day
                                                    }
                                                    onChoose={() =>
                                                        results.setDay(
                                                            day.date ===
                                                                results.day
                                                                ? null
                                                                : day.date,
                                                        )
                                                    }
                                                />
                                            )}
                                        </td>
                                    ))}
                                    <td className="tp-month-week">
                                        {sum !== null && (
                                            <>
                                                <strong data-way={wayOf(sum)}>
                                                    {shortResult(sum)}
                                                </strong>
                                                <small>
                                                    {plural(trades, 'trade')}
                                                </small>
                                            </>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </PartState>
        </section>
    )
}

function OneDay({
    day: { date, result },
    most,
    isChosen,
    onChoose,
}: {
    day: Day
    /** What the day with the largest result made or lost. */
    most: number
    isChosen: boolean
    onChoose: () => void
}) {
    const number = Number(date.slice(8))
    if (result === null) {
        return <span className="tp-month-day">{number}</span>
    }
    const net = Number(result.netPnl)

    return (
        <button
            type="button"
            className="tp-month-day"
            data-result={wayOf(net) || 'even'}
            aria-pressed={isChosen}
            style={{
                // Even the smallest result has a color.
                ['--tp-much' as string]: `${Math.round(14 + (34 * Math.abs(net)) / most)}%`,
            }}
            onClick={onChoose}
        >
            <span aria-hidden="true">{number}</span>
            <span className={HINT}>{dayText(date, true)}</span>
            <strong>{shortResult(net)}</strong>
            <small>
                {result.tradeCount}
                <span> {result.tradeCount === 1 ? 'trade' : 'trades'}</span>
            </small>
        </button>
    )
}
