import { wayOf } from '@traderspost/accounts/text'
import type { Backtest } from '@traderspost/runner'
import { percentText } from '@traderspost/runner/text'
import { cx } from './looks.ts'
import { useStore } from './use-store.ts'

const MONTHS = Array.from({ length: 12 }, (_, index) =>
    new Intl.DateTimeFormat('en-US', {
        month: 'short',
        timeZone: 'UTC',
    }).format(Date.UTC(2026, index)),
)
/** From how many percent on a month has the full color. */
const FULL = 10

/** What each month and each year made, in percent. */
export function MonthTable({
    test,
    className = '',
}: {
    test: Backtest
    className?: string
}) {
    useStore(test)
    const { measures } = test
    if (measures === null) {
        return null
    }
    const months = new Map(
        measures.months.map(({ name, percent }) => [name, percent]),
    )

    return (
        <div className={cx('tp-result-scroll', className)}>
            <table className="tp-months">
                <thead>
                    <tr>
                        <th scope="col">Year</th>
                        {MONTHS.map(name => (
                            <th key={name} scope="col">
                                {name}
                            </th>
                        ))}
                        <th scope="col">Total</th>
                    </tr>
                </thead>
                <tbody>
                    {measures.years.map(({ name, percent }) => (
                        <tr key={name}>
                            <th scope="row">{name}</th>
                            {MONTHS.map((month, index) => (
                                <Cell
                                    key={month}
                                    percent={months.get(
                                        `${name}-${String(index + 1).padStart(2, '0')}`,
                                    )}
                                />
                            ))}
                            <td data-way={wayOf(percent)}>
                                <b>{percentText(percent)}</b>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )
}

const Cell = ({ percent }: { percent: number | undefined }) =>
    percent === undefined ? (
        <td />
    ) : (
        <td
            data-way={wayOf(percent)}
            style={{
                ['--part' as string]: `${Math.round(10 + 40 * Math.min(1, Math.abs(percent) / FULL))}%`,
            }}
        >
            {percentText(percent)}
        </td>
    )
