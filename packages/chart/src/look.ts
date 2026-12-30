// How the trades on the chart look: their colors, and how prices and sizes are written.

import { amountText, moneyText, priceText } from '@traderspost/accounts/text'

export interface Colors {
    up: string
    down: string
    order: string
    /** The line of a price alert. */
    alert: string
    /** The text on a label. */
    text: string
    /** The buttons and the card of a fill, and the line around them. */
    card: string
    line: string
    /** The text on the buttons and the card. */
    cardText: string
}

export interface Look {
    colors: Colors
    priceText: (value: string | number) => string
    amountText: (value: string | number) => string
    /** An amount of money, without its sign. */
    moneyText: (value: number) => string
}

export const DEFAULT_LOOK: Look = {
    colors: {
        up: '#089981',
        down: '#f23645',
        order: '#33a5f2',
        alert: '#a06c0c',
        text: '#ffffff',
        card: '#151f27',
        line: '#233644',
        cardText: '#ffffff',
    },
    priceText: value => priceText(value),
    amountText,
    moneyText,
}

/** For a light page. */
export const LIGHT_LOOK: Look = {
    ...DEFAULT_LOOK,
    colors: {
        up: '#067a67',
        down: '#c9283a',
        order: '#0a74ca',
        alert: '#8a5a00',
        text: '#ffffff',
        card: '#ffffff',
        line: '#c3ced8',
        cardText: '#16212b',
    },
}
