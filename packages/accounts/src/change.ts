// How far a price is from the close before its day.
import type { ChartBar } from './bars.ts'
import { priceText } from './prices.ts'

const DAY = 86_400_000

/** How far a price is from the close before its day. `at` is when it was traded, or undefined when it is itself the newest close. */
export function changeOf(
    price: number,
    at: number | undefined,
    days: ChartBar[],
): {
    before: number | null
    change: number
    percent: number
    way: string
    /** The newest day is over, and this price is of the next one. */
    isNextDay: boolean
} {
    const today = days.at(-1)
    // Before the market opens the newest day is the one before.
    const isNextDay =
        at !== undefined && today !== undefined && at - today.time >= DAY
    const before = (isNextDay ? today : days.at(-2))?.close ?? null
    const change = before === null ? 0 : price - before

    return {
        before,
        change,
        percent: before ? (change / before) * 100 : 0,
        way: change > 0 ? 'up' : change < 0 ? 'down' : '',
        isNextDay,
    }
}

export function changeText({
    price,
    change,
    percent,
}: {
    price: number
    change: number
    percent: number
}): string {
    const sign = change < 0 ? '−' : '+'

    return `${sign}${priceText(Math.abs(change), price)} (${sign}${Math.abs(percent).toFixed(2)}%)`
}
