import type { Bar } from './types.ts'

/** Bars as columns of numbers, which take less room, and go to a worker or into a store at once. */
export interface PackedBars {
    times: Float64Array
    opens: Float64Array
    highs: Float64Array
    lows: Float64Array
    closes: Float64Array
    /** `NaN` where a bar says nothing of it. */
    volumes: Float64Array
}

export function packBars(bars: readonly Bar[]): PackedBars {
    const column = (of: (bar: Bar) => number) => Float64Array.from(bars, of)

    return {
        times: column(({ time }) => time),
        opens: column(({ open }) => open),
        highs: column(({ high }) => high),
        lows: column(({ low }) => low),
        closes: column(({ close }) => close),
        volumes: column(({ volume = Number.NaN }) => volume),
    }
}

export const unpackBars = ({
    times,
    opens,
    highs,
    lows,
    closes,
    volumes,
}: PackedBars): Bar[] =>
    Array.from(times, (time, index) => {
        const volume = volumes[index] ?? Number.NaN
        const bar: Bar = {
            time,
            open: opens[index] ?? 0,
            high: highs[index] ?? 0,
            low: lows[index] ?? 0,
            close: closes[index] ?? 0,
        }
        if (!Number.isNaN(volume)) {
            bar.volume = volume
        }

        return bar
    })
