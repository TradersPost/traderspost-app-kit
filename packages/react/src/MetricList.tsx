import type { Results } from '@traderspost/analytics'
import { allMetrics } from '@traderspost/analytics/text'
import { PartState } from './PartState.tsx'
import { Pending } from './Pending.tsx'
import { useStore } from './use-store.ts'

/** Every metric of Analytics, in a few lists. */
export function MetricList({
    results,
    className = '',
}: {
    results: Results
    className?: string
}) {
    useStore(results)

    return (
        <section aria-label="Metrics" className={className}>
            <PartState
                results={results}
                part={results.summary}
                waiting={<Pending width="100%" />}
            >
                {({ metrics }) => (
                    <div className="tp-metrics">
                        {allMetrics(metrics).map(({ name, metrics: list }) => (
                            <section key={name} aria-label={name}>
                                <h3>{name}</h3>
                                <dl className="tp-details">
                                    {list.map(({ name: one, value, way }) => (
                                        <div key={one}>
                                            <dt>{one}</dt>
                                            <dd data-way={way}>{value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </section>
                        ))}
                    </div>
                )}
            </PartState>
        </section>
    )
}
