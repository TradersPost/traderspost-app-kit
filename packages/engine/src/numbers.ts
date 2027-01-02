/** Ten to the power of each place. All of these are exact, so that a whole number divided by one is the nearest number there is to the decimal. */
const POWERS = [
    1, 1e1, 1e2, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12, 1e13,
    1e14, 1e15, 1e16, 1e17, 1e18, 1e19, 1e20, 1e21, 1e22,
]
const DIGITS = 12

/** By how much to multiply a size so that it has 12 digits before the point. */
function scaleOf(size: number): number {
    if (size >= 1) {
        // Prices and amounts of money are mostly here.
        if (size < 1e4) {
            return size < 1e2
                ? size < 1e1
                    ? 1e11
                    : 1e10
                : size < 1e3
                  ? 1e9
                  : 1e8
        }
        let digits = 5
        while (size >= (POWERS[digits] ?? Infinity)) {
            digits += 1
        }

        return POWERS[DIGITS - digits] ?? 1
    }
    let power = DIGITS
    let shown = size * 10
    while (shown < 1) {
        shown *= 10
        power += 1
    }

    return POWERS[power] ?? Number.NaN
}

/**
 * Without the last digits a calculation with fractions leaves behind, as in 0.30000000000000004. The same as `Number(value.toPrecision(12))`, which took
 * most of the time of a run.
 */
export function clean(value: number): number {
    const size = Math.abs(value)
    if (size < 1e12 && Number.isInteger(value)) {
        return value
    }
    if (size >= 1e-9 && size < 1e11) {
        const power = scaleOf(size)
        const scaled = size * power
        const whole = Math.round(scaled)
        // In the middle of two, the product is not exact enough to tell.
        if (Math.abs(Math.abs(scaled - whole) - 0.5) > 0.001) {
            return value < 0 ? -whole / power : whole / power
        }
    }

    return Number.isNaN(value) ? value : Number(value.toPrecision(DIGITS))
}

export const toStep = (value: number, step: number): number =>
    clean(Math.round(clean(value / step)) * step)

export const downToStep = (value: number, step: number): number =>
    clean(Math.floor(clean(value / step)) * step)

export function sum(values: ArrayLike<number>): number {
    let total = 0
    for (let index = 0; index < values.length; index += 1) {
        total += values[index] ?? 0
    }

    return total
}
