// Indicators that go on from bar to bar. Each takes the next value and gives its own, which is `NaN` until it has seen enough.
// Nothing is more or less than `NaN`, so a strategy that compares them does nothing until all of them are ready.
import type { Bar } from './types.ts'

const { NaN: NONE } = Number

const checkLength = (length: number): number => {
    if (!Number.isInteger(length) || length < 1) {
        throw new Error('The length of an indicator is a whole number from 1.')
    }

    return length
}

export interface Line {
    next(value: number): number
}

/**
 * The sum of the last values, each times how often it counts. Every bar begins a new sum and adds its value to all that are not full yet, so that each
 * one is added up from its oldest value to its newest. Taking the oldest value off one sum instead would leave a little behind each time, and two
 * averages that are the same would no longer be equal.
 */
function summing(length: number, isWeighted = false): Line {
    /** As a ring. The one that began first is at `oldest`. */
    const sums = new Float64Array(checkLength(length))
    let oldest = 0
    let count = 0

    return {
        next(value) {
            if (isWeighted) {
                // The newest sum counts this value once, the one before it twice.
                let times = length
                for (let index = oldest; index < length; index += 1) {
                    sums[index] = (sums[index] ?? 0) + value * times
                    times -= 1
                }
                for (let index = 0; index < oldest; index += 1) {
                    sums[index] = (sums[index] ?? 0) + value * times
                    times -= 1
                }
            } else {
                for (let index = 0; index < length; index += 1) {
                    sums[index] = (sums[index] ?? 0) + value
                }
            }
            const full = sums[oldest] ?? NONE
            sums[oldest] = 0
            oldest = oldest + 1 === length ? 0 : oldest + 1
            if (count < length) {
                count += 1
            }

            return count === length ? full : NONE
        },
    }
}

/** The average of the last values. */
export function sma(length: number): Line {
    const total = summing(length)

    return { next: value => total.next(value) / length }
}

/** An average that starts as that of the first values and then moves by a part of the way to each new one. */
function moving(length: number, part: number): Line {
    checkLength(length)
    const start = sma(length)
    let now = NONE

    return {
        next(value) {
            if (Number.isNaN(value)) {
                return now
            }
            now = Number.isNaN(now)
                ? start.next(value)
                : now + part * (value - now)

            return now
        },
    }
}

/** The average in which newer values count more. */
export const ema = (length: number): Line => moving(length, 2 / (length + 1))

/** The slower average of Wilder, as RSI and ATR use it. */
export const rma = (length: number): Line => moving(length, 1 / length)

/** The average in which the newest value counts as often as it is long, and the oldest once. */
export function wma(length: number): Line {
    const total = summing(length, true)
    const weights = (length * (length + 1)) / 2

    return { next: value => total.next(value) / weights }
}

/** The last values, as a ring. */
class Ring {
    readonly values: Float64Array
    /** Where the next one goes, which is where the oldest is once it is full. */
    at = 0
    isFull = false

    constructor(length: number) {
        this.values = new Float64Array(checkLength(length))
    }

    add(value: number): void {
        this.values[this.at] = value
        this.at += 1
        if (this.at === this.values.length) {
            this.at = 0
            this.isFull = true
        }
    }
}

/** How far the last values are from their average, and that average. */
function spreading(length: number): {
    /** Gives the deviation. */
    next(value: number): number
    mean(): number
} {
    const ring = new Ring(length)
    const average = sma(length)
    let mean = NONE

    return {
        mean: () => mean,
        next(value) {
            ring.add(value)
            mean = average.next(value)
            if (!ring.isFull) {
                return NONE
            }
            const { values, at } = ring
            let total = 0
            for (let index = at; index < length; index += 1) {
                total += ((values[index] ?? 0) - mean) ** 2
            }
            for (let index = 0; index < at; index += 1) {
                total += ((values[index] ?? 0) - mean) ** 2
            }

            return Math.sqrt(total / length)
        },
    }
}

/** How far the last values are from their average. */
export function deviation(length: number): Line {
    const { next } = spreading(length)

    return { next }
}

/** Whether a newer value is as high. Zero is above a negative zero, as `Math.max` has it. */
const isCovered = (older: number, newer: number): boolean =>
    older < newer ||
    (older === newer && (newer !== 0 || 1 / older <= 1 / newer))

/**
 * The highest of the last values, or the lowest with `sign` -1. Only those are kept that can still become it: of two, the older one never does when the
 * newer one is as high.
 */
function most(length: number, sign: 1 | -1): Line {
    const values = new Float64Array(checkLength(length))
    /** At which bar each of them was. */
    const bars = new Float64Array(length)
    let first = 0
    let kept = 0
    let bar = -1
    let unknownUntil = -1
    const placeOf = (index: number) =>
        first + index < length ? first + index : first + index - length

    return {
        next(value) {
            bar += 1
            if (kept > 0 && (bars[first] ?? 0) <= bar - length) {
                first = placeOf(1)
                kept -= 1
            }
            if (Number.isNaN(value)) {
                unknownUntil = bar + length
            } else {
                const signed = value * sign
                while (
                    kept > 0 &&
                    isCovered(values[placeOf(kept - 1)] ?? 0, signed)
                ) {
                    kept -= 1
                }
                const place = placeOf(kept)
                values[place] = signed
                bars[place] = bar
                kept += 1
            }

            return bar < length - 1 || bar < unknownUntil
                ? NONE
                : (values[first] ?? 0) * sign
        },
    }
}

export const highest = (length: number): Line => most(length, 1)

export const lowest = (length: number): Line => most(length, -1)

/** How much a value is above the one this many bars before. */
export function change(length = 1): Line {
    const ring = new Ring(length)

    return {
        next(value) {
            const before = ring.isFull ? (ring.values[ring.at] ?? 0) : NONE
            ring.add(value)

            return value - before
        },
    }
}

/** From 0 to 100: how much of the movement went up. */
export function rsi(length: number): Line {
    const step = change()
    const ups = rma(length)
    const downs = rma(length)

    return {
        next(value) {
            const moved = step.next(value)
            const up = ups.next(Math.max(moved, 0))
            const down = downs.next(Math.max(-moved, 0))

            return down === 0 ? 100 : 100 - 100 / (1 + up / down)
        },
    }
}

/** How far the price went in a bar, with the gap before it. */
export function trueRange(): { next(bar: Bar): number } {
    let before = NONE

    return {
        next({ high, low, close }) {
            const range = Number.isNaN(before)
                ? high - low
                : Math.max(
                      high - low,
                      Math.abs(high - before),
                      Math.abs(low - before),
                  )
            before = close

            return range
        },
    }
}

/** How far the price usually goes in a bar. */
export function atr(length: number): { next(bar: Bar): number } {
    const range = trueRange()
    const average = rma(length)

    return { next: bar => average.next(range.next(bar)) }
}

export function macd(
    fast = 12,
    slow = 26,
    smooth = 9,
): {
    next(value: number): { line: number; signal: number; histogram: number }
} {
    const quick = ema(fast)
    const calm = ema(slow)
    const average = ema(smooth)

    return {
        next(value) {
            const line = quick.next(value) - calm.next(value)
            const signal = average.next(line)

            return { line, signal, histogram: line - signal }
        },
    }
}

export interface Band {
    upper: number
    middle: number
    lower: number
}

export function bollinger(
    length = 20,
    width = 2,
): { next(value: number): Band } {
    const spread = spreading(length)

    return {
        next(value) {
            const away = width * spread.next(value)
            const middle = spread.mean()

            return { upper: middle + away, middle, lower: middle - away }
        },
    }
}

/** The highest high and the lowest low. It has the bar of now in it: for a breakout, compare with what it gave at the bar before. */
export function channel(length: number): { next(bar: Bar): Band } {
    const top = highest(length)
    const bottom = lowest(length)

    return {
        next({ high, low }) {
            const upper = top.next(high)
            const lower = bottom.next(low)

            return { upper, middle: (upper + lower) / 2, lower }
        },
    }
}

/** From 0 to 100: where the close is between the lowest low and the highest high. */
export function stochastic(length = 14): { next(bar: Bar): number } {
    const range = channel(length)

    return {
        next(bar) {
            const { upper, lower } = range.next(bar)

            return upper === lower
                ? 50
                : (100 * (bar.close - lower)) / (upper - lower)
        },
    }
}

/** The average price by volume. `isNew` starts it again, as at the open of a day. */
export function vwap(): { next(bar: Bar, isNew?: boolean): number } {
    let money = 0
    let traded = 0

    return {
        next({ high, low, close, volume = 0 }, isNew = false) {
            if (isNew) {
                money = 0
                traded = 0
            }
            money += ((high + low + close) / 3) * volume
            traded += volume

            return traded === 0 ? NONE : money / traded
        },
    }
}

/** Tells when one line goes through another. */
export function cross(): {
    next(one: number, other: number): 'up' | 'down' | null
} {
    let before = NONE

    return {
        next(one, other) {
            const now = one - other
            const went =
                before <= 0 && now > 0
                    ? 'up'
                    : before >= 0 && now < 0
                      ? 'down'
                      : null
            before = now

            return went
        },
    }
}
