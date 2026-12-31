const SHORT = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 1,
})
const WHOLE = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
})

/** What an account is worth, short as $12.5K or without cents. */
export const amountIn = (value: number, isWhole = false): string =>
    (isWhole ? WHOLE : SHORT).format(value)
