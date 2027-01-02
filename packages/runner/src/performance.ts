import { curveOf, type Result } from '@traderspost/engine'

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
    result: Pick<Result, 'equity' | 'settings'>,
    most = 400,
): Performance {
    const { capital } = result.settings
    const { length, times, equities, prices } = curveOf(result)
    const every = Math.max(1, Math.ceil(length / most))
    const first = prices[0] ?? 1
    const points: PerformancePoint[] = []
    let peak = capital
    let below = 0
    let deepest = 0
    for (let index = 0; index < length; index += 1) {
        const equity = equities[index] ?? 0
        peak = Math.max(peak, equity)
        below = Math.max(below, (100 * (peak - equity)) / peak)
        deepest = Math.max(deepest, below)
        if ((index + 1) % every === 0 || index === length - 1) {
            points.push({
                time: times[index] ?? 0,
                equity,
                held: (capital * (prices[index] ?? 0)) / first,
                below,
            })
            below = 0
        }
    }

    return { points, deepest }
}
