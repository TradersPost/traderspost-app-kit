/** Without the last digits a calculation with fractions leaves behind, as in 0.30000000000000004. */
export const clean = (value: number): number => Number(value.toPrecision(12))

export const toStep = (value: number, step: number): number =>
    clean(Math.round(clean(value / step)) * step)

export const downToStep = (value: number, step: number): number =>
    clean(Math.floor(clean(value / step)) * step)

export const sum = (values: number[]): number =>
    values.reduce((total, value) => total + value, 0)
