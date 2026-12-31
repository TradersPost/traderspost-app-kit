const POWERS = Array.from({ length: 13 }, (_, power) => 10 ** power)

/**
 * Without the last digits a calculation with fractions leaves behind, as in 0.30000000000000004. The same as `Number(value.toPrecision(12))`, which took
 * most of the time of a run.
 */
export function clean(value: number): number {
    const size = Math.abs(value)
    if (Number.isInteger(value) && size < 1e12) {
        return value
    }
    if (size >= 1 && size < 1e11) {
        let digits = 1
        while (size >= (POWERS[digits] ?? Infinity)) {
            digits += 1
        }
        const power = POWERS[12 - digits] ?? 1
        const scaled = size * power
        const whole = Math.round(scaled)
        // In the middle of two, the product is not exact enough to tell.
        if (Math.abs(Math.abs(scaled - whole) - 0.5) > 0.001) {
            return value < 0 ? -whole / power : whole / power
        }
    }

    return Number(value.toPrecision(12))
}

export const toStep = (value: number, step: number): number =>
    clean(Math.round(clean(value / step)) * step)

export const downToStep = (value: number, step: number): number =>
    clean(Math.floor(clean(value / step)) * step)

export const sum = (values: number[]): number =>
    values.reduce((total, value) => total + value, 0)
