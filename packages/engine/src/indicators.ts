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

/** The last values, the oldest first. */
class Window {
    values: number[] = []
    #length: number

    constructor(length: number) {
        this.#length = checkLength(length)
    }

    /** False until it is full. */
    add(value: number): boolean {
        this.values.push(value)
        if (this.values.length > this.#length) {
            this.values.shift()
        }

        return this.values.length === this.#length
    }
}

export interface Line {
    next(value: number): number
}

/** The average of the last values. */
export function sma(length: number): Line {
    const window = new Window(length)

    return {
        next: value =>
            window.add(value)
                ? window.values.reduce((total, one) => total + one, 0) / length
                : NONE,
    }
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
    const window = new Window(length)
    const weights = (length * (length + 1)) / 2

    return {
        next: value =>
            window.add(value)
                ? window.values.reduce(
                      (total, one, index) => total + one * (index + 1),
                      0,
                  ) / weights
                : NONE,
    }
}

/** How far the last values are from their average. */
export function deviation(length: number): Line {
    const window = new Window(length)

    return {
        next(value) {
            if (!window.add(value)) {
                return NONE
            }
            const { values } = window
            const mean = values.reduce((total, one) => total + one, 0) / length

            return Math.sqrt(
                values.reduce((total, one) => total + (one - mean) ** 2, 0) /
                    length,
            )
        },
    }
}

export function highest(length: number): Line {
    const window = new Window(length)

    return {
        next: value => (window.add(value) ? Math.max(...window.values) : NONE),
    }
}

export function lowest(length: number): Line {
    const window = new Window(length)

    return {
        next: value => (window.add(value) ? Math.min(...window.values) : NONE),
    }
}

/** How much a value is above the one this many bars before. */
export function change(length = 1): Line {
    const window = new Window(checkLength(length) + 1)

    return {
        next: value =>
            window.add(value) ? value - (window.values[0] ?? NONE) : NONE,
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
    const average = sma(length)
    const spread = deviation(length)

    return {
        next(value) {
            const middle = average.next(value)
            const away = width * spread.next(value)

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
