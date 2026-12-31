import { type Bar, type Desk, defineStrategy } from '../src/index.ts'

const MINUTE = 60_000

/** Bars from `[open, high, low, close]`, a minute each. */
export const barsOf = (...prices: [number, number, number, number][]): Bar[] =>
    prices.map(([open, high, low, close], index) => ({
        time: index * MINUTE,
        open,
        high,
        low,
        close,
        volume: 100,
    }))

/** A bar that stays at one price. */
export const flat = (price: number): [number, number, number, number] => [
    price,
    price,
    price,
    price,
]

/** Does something at the close of the bars with these numbers. */
export const script = (steps: Record<number, (desk: Desk) => void>) =>
    defineStrategy({
        name: 'Script',
        start: desk => () => steps[desk.index]?.(desk as unknown as Desk),
    })

/** Moves that look like those of a market, and are always the same. */
export function walk(count: number, seed = 1): Bar[] {
    let state = seed
    const random = () => {
        state = (state * 48_271) % 2_147_483_647

        return state / 2_147_483_647
    }
    let price = 100
    const cents = (value: number) => Math.round(value * 100) / 100

    return Array.from({ length: count }, (_, index) => {
        const open = price
        const close = cents(Math.max(1, open + (random() - 0.5) * 2))
        const high = cents(Math.max(open, close) + random())
        const low = cents(Math.max(0.5, Math.min(open, close) - random()))
        price = close

        return {
            time: index * 3_600_000,
            open,
            high,
            low,
            close,
            volume: Math.round(random() * 1000),
        }
    })
}
