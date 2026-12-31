import type { AnalyticsCumulativePnlPoint } from '@traderspost/sdk'

/** A moment of the line, and where it is in the picture. */
export interface CurvePoint {
    x: number
    y: number
    /** What was made up to here. */
    total: number
    /** How far that is below the highest it was before, zero or less. */
    below: number
    point: AnalyticsCumulativePnlPoint
}

export interface Curve {
    points: CurvePoint[]
    /** Where nothing is made or lost. It is always in the picture. */
    zero: number
    /** Round amounts to write beside it, from high to low. */
    ticks: { value: number; y: number }[]
}

/** For bars of what was made and lost from one zero: where that is and how long each bar is, in percent of the room there is. */
export function scaleOf(values: number[]): {
    /** From the end of the losses. */
    zero: number
    sizeOf: (value: number) => number
} {
    const low = Math.min(0, ...values)
    const span = Math.max(0, ...values) - low || 1

    return {
        zero: (100 * -low) / span || 0,
        sizeOf: value => (100 * Math.abs(value)) / span,
    }
}

/** The line of the profit in a picture of this size. It starts at zero, before the first trade. */
export function curveOf(
    points: AnalyticsCumulativePnlPoint[],
    width: number,
    height: number,
): Curve {
    const totals = points.map(({ cumulativePnl }) => Number(cumulativePnl))
    const values = ticksOf(Math.min(0, ...totals), Math.max(0, ...totals))
    const high = values[0] ?? 1
    const low = values.at(-1) ?? 0
    const yOf = (value: number) => ((high - value) / (high - low)) * height
    let peak = 0

    return {
        points: points.map((point, index) => {
            const total = totals[index] ?? 0
            peak = Math.max(peak, total)

            return {
                x: ((index + 1) / points.length) * width,
                y: yOf(total),
                total,
                below: total - peak,
                point,
            }
        }),
        zero: yOf(0),
        ticks: values.map(value => ({ value, y: yOf(value) })),
    }
}

/** Three to eight round amounts that have both ends between them, from high to low. */
function ticksOf(low: number, high: number): number[] {
    const span = high - low || 1
    const rough = span / 5
    const power = 10 ** Math.floor(Math.log10(rough))
    const step =
        power * ([1, 2, 2.5, 5].find(one => one * power >= rough) ?? 10)
    const first = Math.floor(low / step)
    const last = Math.max(Math.ceil(high / step), first + 1)

    return Array.from(
        { length: last - first + 1 },
        // Zero without a sign.
        (_, index) => (last - index) * step || 0,
    )
}
