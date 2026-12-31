import { plural, wayOf } from '@traderspost/accounts/text'
import { type CurvePoint, curveOf, type Results } from '@traderspost/analytics'
import {
    periodText,
    resultText,
    shortResult,
} from '@traderspost/analytics/text'
import { type KeyboardEvent, type PointerEvent, useId, useState } from 'react'
import { PartState } from './PartState.tsx'
import { useStore } from './use-store.ts'

const WIDTH = 1_000
const HEIGHT = 300

/** The line of what was made since the start of the range, green above zero and red below. Point at it, or use the arrow keys, to read a day. */
export function PnlCurve({
    results,
    className = '',
}: {
    results: Results
    className?: string
}) {
    useStore(results)

    return (
        <section aria-label="Cumulative P&L" className={className}>
            <PartState
                results={results}
                part={results.curve}
                waiting={<div className="tp-curve" />}
            >
                {({ points }) =>
                    points.length === 0 ? (
                        <p className="tp-result-none tp-curve">
                            No closed trades in this range.
                        </p>
                    ) : (
                        // A new line has other days.
                        <Line
                            key={`${points[0]?.period} ${points.length}`}
                            curve={curveOf(points, WIDTH, HEIGHT)}
                        />
                    )
                }
            </PartState>
        </section>
    )
}

function Line({
    curve: { points, zero, ticks },
}: {
    curve: ReturnType<typeof curveOf>
}) {
    const id = useId()
    const [at, setAt] = useState<number | null>(null)
    const looked = at === null ? undefined : points[at]
    const path = [
        `0,${zero}`,
        ...points.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`),
    ].join(' ')
    const look = ({ clientX, currentTarget }: PointerEvent) => {
        const { left, width } = currentTarget.getBoundingClientRect()
        const x = ((clientX - left) / width) * WIDTH
        const far = points.map(point => Math.abs(point.x - x))
        setAt(far.indexOf(Math.min(...far)))
    }
    const press = (event: KeyboardEvent) => {
        const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
        if (by !== undefined) {
            event.preventDefault()
            setAt(old =>
                Math.min(
                    points.length - 1,
                    Math.max(0, (old ?? points.length - 1) + by),
                ),
            )
        }
    }
    const last = points.length - 1

    return (
        <figure className="tp-curve">
            <div
                className="tp-curve-plot"
                role="slider"
                tabIndex={0}
                aria-label="Cumulative P&L"
                aria-valuemin={0}
                aria-valuemax={last}
                aria-valuenow={at ?? last}
                aria-valuetext={textOf(points[at ?? last])}
                onPointerMove={look}
                onPointerLeave={() => setAt(null)}
                onKeyDown={press}
                onBlur={() => setAt(null)}
            >
                <svg
                    viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                    preserveAspectRatio="none"
                    aria-hidden="true"
                >
                    <clipPath id={`${id}-up`}>
                        <rect width={WIDTH} height={zero} y="0" />
                    </clipPath>
                    <clipPath id={`${id}-down`}>
                        <rect width={WIDTH} height={HEIGHT - zero} y={zero} />
                    </clipPath>
                    {ticks.map(({ value, y }) => (
                        <line
                            key={value}
                            x2={WIDTH}
                            y1={y}
                            y2={y}
                            data-zero={value === 0 || undefined}
                        />
                    ))}
                    {(['up', 'down'] as const).map(way => (
                        <g
                            key={way}
                            data-way={way}
                            clipPath={`url(#${id}-${way})`}
                        >
                            <polygon points={`${path} ${WIDTH},${zero}`} />
                            <polyline points={path} />
                        </g>
                    ))}
                </svg>
                {looked !== undefined && <Looked at={looked} />}
            </div>
            <div className="tp-curve-ticks" aria-hidden="true">
                {ticks.map(({ value, y }) => (
                    <span key={value} style={{ top: `${(100 * y) / HEIGHT}%` }}>
                        {value === 0 ? '$0' : shortResult(value)}
                    </span>
                ))}
            </div>
            <figcaption aria-hidden="true">
                {/* Under its point, but not under the last one. */}
                <span
                    style={
                        last > 0
                            ? {
                                  marginLeft: `min(${(100 * (points[0]?.x ?? 0)) / WIDTH}%, 60%)`,
                              }
                            : undefined
                    }
                >
                    {periodText(points[0]?.point.period ?? '')}
                </span>
                {last > 0 && (
                    <span>{periodText(points[last]?.point.period ?? '')}</span>
                )}
            </figcaption>
        </figure>
    )
}

const Looked = ({ at: { x, y, total, below, point } }: { at: CurvePoint }) => (
    <>
        <i
            className="tp-curve-cross"
            style={{ left: `${(100 * x) / WIDTH}%` }}
        />
        <i
            className="tp-curve-dot"
            data-way={wayOf(total)}
            style={{
                left: `${(100 * x) / WIDTH}%`,
                top: `${(100 * y) / HEIGHT}%`,
            }}
        />
        <dl
            className="tp-curve-note"
            data-end={x > WIDTH / 2 ? 'left' : 'right'}
            style={{ left: `${(100 * x) / WIDTH}%` }}
        >
            <dt>{periodText(point.period)}</dt>
            <dd data-way={wayOf(total)}>{resultText(total)}</dd>
            <dd>
                <span data-way={wayOf(Number(point.netPnl))}>
                    {resultText(point.netPnl)}
                </span>{' '}
                in {plural(point.tradeCount, 'trade')}
            </dd>
            {below < 0 && (
                <dd>{resultText(below).slice(1)} below the highest</dd>
            )}
        </dl>
    </>
)

const textOf = (at: CurvePoint | undefined) =>
    at === undefined
        ? ''
        : `${periodText(at.point.period)}: ${resultText(at.total)}`
