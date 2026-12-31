// The way of the price through a bar that is still open, as the stream tells it: each message is the whole bar up to now.
import type { Bar } from '@traderspost/engine'

type Seen = Pick<Bar, 'high' | 'low' | 'close'>

/** Where the price went since the last message, or since the open. A high and a low that are both new come in the order that is nearer. */
export function wayTo(bar: Bar, seen: Seen | null): number[] {
    const { high, low, close } = seen ?? {
        high: bar.open,
        low: bar.open,
        close: bar.open,
    }
    const between = [
        ...(bar.high > high ? [bar.high] : []),
        ...(bar.low < low ? [bar.low] : []),
    ].sort((a, b) => Math.abs(a - close) - Math.abs(b - close))

    return [...(seen === null ? [bar.open] : []), ...between, bar.close]
}

/** What has to be remembered of a way on which nothing filled: its first price, its last, and the highest and lowest in their order. */
export function shortened(prices: number[]): number[] {
    const kept = new Set([
        0,
        prices.indexOf(Math.max(...prices)),
        prices.indexOf(Math.min(...prices)),
        prices.length - 1,
    ])

    return prices.filter((_, index) => kept.has(index))
}
