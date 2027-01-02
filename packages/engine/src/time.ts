import type { Bar } from './types.ts'

export interface Clock {
    /** As `2026-01-31`. */
    day: string
    hour: number
    minute: number
    /** From 1 for Monday to 7 for Sunday. */
    weekday: number
}

const MINUTE = 60_000
const HOUR = 3_600_000
const DAY = 86_400_000
const WEEK = 7 * DAY

/**
 * How far the clocks of a time zone are from UTC. Asking for that is slow, so it is asked once for a week in which they did not change. No zone
 * changes twice within one.
 */
function offsetsOf(timezone: string): (time: number) => number {
    const format = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    })
    const read = (time: number): number => {
        const parts = Object.fromEntries(
            format
                .formatToParts(time)
                .map(({ type, value }) => [type, Number(value)]),
        )

        return (
            Date.UTC(
                parts.year ?? 0,
                (parts.month ?? 1) - 1,
                parts.day ?? 1,
                parts.hour ?? 0,
                parts.minute ?? 0,
            ) - time
        )
    }
    /** At the start of each week, and at each hour of one in which the clocks changed. */
    const known = new Map<number, number>()
    const at = (time: number): number => {
        let offset = known.get(time)
        if (offset === undefined) {
            offset = read(time)
            known.set(time, offset)
        }

        return offset
    }
    // Most questions are about the same week or hour as the one before.
    let from = Number.NaN
    let to = Number.NaN
    let now = 0

    return time => {
        if (!(time >= from && time < to)) {
            const week = Math.floor(time / WEEK) * WEEK
            const before = at(week)
            if (before === at(week + WEEK)) {
                from = week
                to = week + WEEK
                now = before
            } else {
                // The clocks change at full hours, so all minutes of one hour are this far from UTC.
                from = Math.floor(time / HOUR) * HOUR
                to = from + HOUR
                now = at(from)
            }
        }

        return now
    }
}

/** What a clock shows in a time zone, as `America/New_York`. Make it once: finding out about a zone takes a while. */
export function clockIn(timezone: string): (time: number) => Clock {
    const offsetAt = offsetsOf(timezone)
    /** The day that is shown, as how many there were since 1970, and its name. */
    let shown = Number.NaN
    let day = ''
    let weekday = 0

    return time => {
        const there = time + offsetAt(time)
        const number = Math.floor(there / DAY)
        if (number !== shown) {
            const date = new Date(number * DAY)
            day = date.toISOString().slice(0, 10)
            weekday = date.getUTCDay() || 7
            shown = number
        }
        const minutes = Math.floor((there - number * DAY) / MINUTE)

        return {
            day,
            hour: Math.floor(minutes / 60),
            minute: minutes % 60,
            weekday,
        }
    }
}

/** The minute of the day of a time, as `09:30`, or `NaN`. */
export function minuteOf(time: string): number {
    const [, hour, minute] = /^(\d{1,2}):(\d{2})$/.exec(time) ?? []

    return Number(hour) * 60 + Number(minute)
}

/** What a finder of `insideOf` was made from, for a worker, which cannot be given a function. */
const finders = new WeakMap<object, readonly Bar[]>()

export const smallOf = (inside: object): readonly Bar[] | undefined =>
    finders.get(inside)

/** Finds the small bars inside of each big one. Both have to be in order. */
export function insideOf(
    bars: readonly Bar[],
    small: readonly Bar[],
): (bar: Bar) => readonly Bar[] {
    const found = new Map<number, readonly Bar[]>()
    let at = 0
    for (const [index, { time }] of bars.entries()) {
        const end = bars[index + 1]?.time ?? Infinity
        while ((small[at]?.time ?? Infinity) < time) {
            at += 1
        }
        const first = at
        while ((small[at]?.time ?? Infinity) < end) {
            at += 1
        }
        found.set(time, small.slice(first, at))
    }

    const inside = ({ time }: Bar) => found.get(time) ?? []
    finders.set(inside, small)

    return inside
}

/** Bigger bars out of small ones, as 1h out of 5m. It gives one only when it is over, at the first small bar of the next. */
export function bigger(
    /** What the small bars of one big one have in common, as the day of a clock. */
    keyOf: (time: number) => number | string,
): { next(bar: Bar): Bar | null } {
    let key: number | string | undefined
    let now: Bar | undefined

    return {
        next(bar) {
            const its = keyOf(bar.time)
            if (now !== undefined && its === key) {
                now = {
                    ...now,
                    high: Math.max(now.high, bar.high),
                    low: Math.min(now.low, bar.low),
                    close: bar.close,
                    volume: (now.volume ?? 0) + (bar.volume ?? 0),
                }

                return null
            }
            const over = now ?? null
            key = its
            now = { ...bar }

            return over
        },
    }
}

/** For `bigger`: bars of this many minutes, from midnight in UTC. */
export const minutes =
    (count: number) =>
    (time: number): number =>
        Math.floor(time / (count * 60_000))
