import { ticksOf } from '@traderspost/analytics'
import { type Backtest, performanceOf } from '@traderspost/runner'
import { cn } from 'cn'
import { useMemo } from 'react'
import { amountIn } from './amounts.ts'
import { Plot } from './Plot.tsx'
import { useStore } from './use-store.ts'

/** What the account was worth against buying and holding, and below it how far it was from its highest. Point at it, or use the arrow keys, to read a moment. */
export function PerformanceChart({
    test,
    className = '',
}: {
    test: Backtest
    className?: string
}) {
    useStore(test)
    const { result, timezone } = test
    // Not again while the next test runs.
    const performance = useMemo(
        () => (result === null ? null : performanceOf(result)),
        [result],
    )
    if (performance === null || performance.points.length < 2) {
        return (
            <section
                aria-label="Performance"
                className={cn('tp-performance', className)}
            >
                <div className="tp-plot" />
            </section>
        )
    }
    const { points, deepest } = performance
    const values = points.flatMap(({ equity, held }) => [equity, held])
    const day = new Intl.DateTimeFormat('en-US', {
        dateStyle: 'medium',
        timeZone: timezone,
    })
    const xs = points.map(({ time }) => time)

    return (
        <section
            aria-label="Performance"
            className={cn('tp-performance', className)}
        >
            <ul className="tp-legend">
                <li data-line="account">The strategy</li>
                <li data-line="held">Buying and holding</li>
                <li data-line="below">Below its highest</li>
            </ul>
            <Plot
                label="What the account was worth"
                xs={xs}
                panes={[
                    {
                        share: 3,
                        ticks: ticksOf(
                            values.reduce((a, b) => Math.min(a, b)),
                            values.reduce((a, b) => Math.max(a, b)),
                        ),
                        textOf: value => amountIn(value),
                        lines: [
                            {
                                name: 'held',
                                values: points.map(({ held }) => held),
                            },
                            {
                                name: 'account',
                                values: points.map(({ equity }) => equity),
                            },
                        ],
                    },
                    {
                        share: 1,
                        ticks: [0, -Math.max(deepest, 0.1)],
                        textOf: value =>
                            value === 0 ? '0%' : `−${(-value).toFixed(1)}%`,
                        lines: [
                            {
                                name: 'below',
                                isArea: true,
                                values: points.map(({ below }) => -below),
                            },
                        ],
                    },
                ]}
                ends={[
                    day.format(points[0]?.time),
                    day.format(points.at(-1)?.time),
                ]}
                noteOf={index => {
                    const point = points[index]

                    return point === undefined
                        ? null
                        : {
                              title: day.format(point.time),
                              rows: [
                                  [
                                      'The strategy',
                                      amountIn(point.equity, true),
                                  ],
                                  ['Holding', amountIn(point.held, true)],
                                  [
                                      'Below its highest',
                                      `${point.below.toFixed(1)}%`,
                                  ],
                              ],
                          }
                }}
            />
        </section>
    )
}
