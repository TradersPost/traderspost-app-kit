// How the trades on the chart look: their colors, and how prices and sizes are written.

export interface Colors {
    up: string
    down: string
    order: string
    /** The text on a label. */
    text: string
    /** The buttons and the card of a fill, and the line around them. */
    card: string
    line: string
}

export interface Look {
    colors: Colors
    priceText: (value: string | number) => string
    amountText: (value: string | number) => string
    /** An amount of money, without its sign. */
    moneyText: (value: number) => string
}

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
/** An amount of money, without its sign. */
export const moneyText = (value: number): string =>
    Math.abs(value).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })
export const capitalized = (text: string): string =>
    text.charAt(0).toUpperCase() + text.slice(1)

export const DEFAULT_LOOK: Look = {
    colors: {
        up: '#089981',
        down: '#f23645',
        order: '#33a5f2',
        text: '#ffffff',
        card: '#151f27',
        line: '#233644',
    },
    priceText: value => priceText(value),
    amountText,
    moneyText,
}
