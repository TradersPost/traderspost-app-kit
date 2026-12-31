import type { Result } from '@traderspost/engine'

export interface PerformancePoint {
    time: number
    /** What the account was worth, and what it would have been with the same money in the symbol from the start. */
    equity: number
    held: number
    /** How far the account was below its highest, in percent, zero or more. */
    below: number
}

export interface Performance {
    points: PerformancePoint[]
    /** The deepest of `below`. */
    deepest: number
}

/** What the account was worth over time, in at most so many points. Of the points between two of them, the deepest fall is kept. */
export function performanceOf(
    { equity, settings: { capital } }: Pick<Result, 'equity' | 'settings'>,
    most = 400,
): Performance {
    const every = Math.max(1, Math.ceil(equity.length / most))
    const first = equity[0]?.price ?? 1
    const points: PerformancePoint[] = []
    let peak = capital
    let below = 0
    let deepest = 0
    for (const [index, one] of equity.entries()) {
        peak = Math.max(peak, one.equity)
        below = Math.max(below, (100 * (peak - one.equity)) / peak)
        deepest = Math.max(deepest, below)
        if ((index + 1) % every === 0 || index === equity.length - 1) {
            points.push({
                time: one.time,
                equity: one.equity,
                held: (capital * one.price) / first,
                below,
            })
            below = 0
        }
    }

    return { points, deepest }
}
