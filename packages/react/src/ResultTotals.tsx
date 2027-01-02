import { wayOf } from '@traderspost/accounts/text'
import type { Range, Results } from '@traderspost/analytics'
import {
    type Metric,
    mainMetrics,
    rangeText,
    resultText,
} from '@traderspost/analytics/text'
import { cn } from 'cn'
import { WAY } from './looks.ts'
import { PartState } from './PartState.tsx'
import { Pending } from './Pending.tsx'
import { useStore } from './use-store.ts'

const NAMES = [
    'Win rate',
    'Profit factor',
    'Average win',
    'Average loss',
    'Max drawdown',
    'Trades',
]

/** What was made after fees, large, and the few numbers to judge it by. */
export function ResultTotals({
    results,
    className = '',
}: {
    results: Results
    className?: string
}) {
    useStore(results)
    const { summary, filters } = results

    return (
        <section
            aria-label="Results"
            className={cn('tp-result-totals', className)}
        >
            <PartState
                results={results}
                part={summary}
                waiting={
                    <Numbers
                        title={titleOf(filters.range)}
                        net={null}
                        metrics={NAMES.map(name => ({ name, value: null }))}
                    />
                }
            >
                {({ metrics }) => (
                    <Numbers
                        title={titleOf(filters.range)}
                        net={
                            // Without a trade there is no result, which is nothing made.
                            metrics.tradeCount === 0
                                ? '$0.00'
                                : resultText(metrics.netPnl)
                        }
                        way={wayOf(Number(metrics.netPnl))}
                        metrics={mainMetrics(metrics)}
                    />
                )}
            </PartState>
        </section>
    )
}

/** The range in the middle of a line: the names of months stay as they are. */
const titleOf = (range: Range) =>
    typeof range === 'string'
        ? rangeText(range).toLowerCase()
        : rangeText(range)

const Numbers = ({
    title,
    net,
    way = '',
    metrics,
}: {
    title: string
    net: string | null
    way?: string
    metrics: (Omit<Metric, 'value'> & { value: string | null })[]
}) => (
    <>
        <p className="tp-result-title">Net P&amp;L, {title}</p>
        <p className={cn('tp-total-value', WAY)} data-way={way}>
            {net ?? <Pending width="7ch" />}
        </p>
        <dl className="tp-result-metrics">
            {metrics.map(({ name, value, way: one }) => (
                <div key={name}>
                    <dt>{name}</dt>
                    <dd data-way={one}>{value ?? <Pending width="6ch" />}</dd>
                </div>
            ))}
        </dl>
    </>
)
