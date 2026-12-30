// How prices and amounts are written.

export const amountText = (value: string | number): string =>
    Number(value).toLocaleString(undefined, { maximumFractionDigits: 8 })
/** A price, with more decimals when it is small. `like` is the price whose decimals it has, for the change of one. */
export const priceText = (
    value: string | number,
    like: string | number = value,
): string =>
    Number(value).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: Math.abs(Number(like)) < 10 ? 5 : 2,
    })
