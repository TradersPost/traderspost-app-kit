import { type KeyboardEvent, type PointerEvent, useState } from 'react'

const WIDTH = 1_000

interface Pane {
    /** How much of the height it gets, next to the others. */
    share: number
    /** From high to low. The first and the last are its ends. */
    ticks: number[]
    textOf: (value: number) => string
    /** One value for each x. The later ones are over the others. */
    lines: { name: string; values: number[]; isArea?: boolean }[]
    /** Between two rows of values. */
    bands?: { name: string; high: number[]; low: number[] }[]
}

/** Lines over the same x, in panes above each other. Each pane has one scale. */
export function Plot({
    label,
    xs,
    panes,
    ends,
    noteOf,
}: {
    label: string
    xs: number[]
    panes: Pane[]
    /** What is written below the first and the last x. */
    ends: [string, string]
    noteOf: (
        index: number,
    ) => { title: string; rows: [name: string, value: string][] } | null
}) {
    const [at, setAt] = useState<number | null>(null)
    const last = xs.length - 1
    const first = xs[0] ?? 0
    const span = (xs[last] ?? 1) - first || 1
    const partOf = (index: number) => ((xs[index] ?? 0) - first) / span
    // A plot with fewer points than the one that was looked at.
    const looked = at === null ? null : Math.min(at, last)
    const note = noteOf(looked ?? last)
    const look = ({ clientX, currentTarget }: PointerEvent) => {
        const { left, width } = currentTarget.getBoundingClientRect()
        const x = first + ((clientX - left) / width) * span
        const after = xs.findIndex(one => one >= x)
        const isBefore =
            after > 0 && x - (xs[after - 1] ?? 0) < (xs[after] ?? 0) - x
        setAt(after === -1 ? last : isBefore ? after - 1 : after)
    }
    const press = (event: KeyboardEvent) => {
        const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
        if (by !== undefined) {
            event.preventDefault()
            // A step that can be seen, however many points there are.
            const step = by * Math.max(1, Math.round(last / 100))
            setAt(Math.min(last, Math.max(0, (looked ?? last) + step)))
        }
    }

    return (
        <figure className="tp-plot">
            <div
                className="tp-plot-panes"
                role="slider"
                tabIndex={0}
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={last}
                aria-valuenow={looked ?? last}
                aria-valuetext={
                    note === null
                        ? ''
                        : `${note.title}: ${note.rows.map(row => row.join(' ')).join(', ')}`
                }
                onPointerMove={look}
                onPointerLeave={() => setAt(null)}
                onKeyDown={press}
                onBlur={() => setAt(null)}
            >
                {panes.map(pane => (
                    <Pane
                        key={pane.lines.map(({ name }) => name).join()}
                        pane={pane}
                        partOf={partOf}
                    />
                ))}
                {looked !== null && note !== null && (
                    <>
                        <i
                            className="tp-curve-cross"
                            style={{ left: `${100 * partOf(looked)}%` }}
                        />
                        <dl
                            className="tp-curve-note tp-plot-note"
                            data-end={partOf(looked) > 0.5 ? 'left' : 'right'}
                            style={{ left: `${100 * partOf(looked)}%` }}
                        >
                            <dt>{note.title}</dt>
                            {note.rows.map(([name, value]) => (
                                <dd key={name}>
                                    {name} <b>{value}</b>
                                </dd>
                            ))}
                        </dl>
                    </>
                )}
            </div>
            <figcaption aria-hidden="true">
                <span>{ends[0]}</span>
                <span>{ends[1]}</span>
            </figcaption>
        </figure>
    )
}

function Pane({
    pane: { share, ticks, textOf, lines, bands = [] },
    partOf,
}: {
    pane: Pane
    partOf: (index: number) => number
}) {
    const high = ticks[0] ?? 1
    const span = high - (ticks.at(-1) ?? 0) || 1
    const yOf = (value: number) => (100 * (high - value)) / span
    const path = (values: number[]) =>
        values.map(
            (value, index) =>
                `${(partOf(index) * WIDTH).toFixed(1)},${yOf(value).toFixed(2)}`,
        )

    return (
        <div className="tp-plot-pane" style={{ flexGrow: share }}>
            <svg
                viewBox={`0 0 ${WIDTH} 100`}
                preserveAspectRatio="none"
                aria-hidden="true"
            >
                {ticks.map(value => (
                    <line
                        key={value}
                        x2={WIDTH}
                        y1={yOf(value)}
                        y2={yOf(value)}
                    />
                ))}
                {bands.map(band => (
                    <polygon
                        key={band.name}
                        data-line={band.name}
                        points={[
                            ...path(band.high),
                            ...path(band.low).reverse(),
                        ].join(' ')}
                    />
                ))}
                {lines.map(({ name, values, isArea = false }) => (
                    <g key={name} data-line={name}>
                        {isArea && (
                            <polygon
                                points={`0,0 ${path(values).join(' ')} ${WIDTH},0`}
                            />
                        )}
                        <polyline points={path(values).join(' ')} />
                    </g>
                ))}
            </svg>
            <div className="tp-curve-ticks tp-plot-ticks" aria-hidden="true">
                {ticks.map(value => (
                    <span key={value} style={{ top: `${yOf(value)}%` }}>
                        {textOf(value)}
                    </span>
                ))}
            </div>
        </div>
    )
}
