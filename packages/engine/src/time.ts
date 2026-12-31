import type { Bar } from './types.ts'

export interface Clock {
    /** As `2026-01-31`. */
    day: string
    hour: number
    minute: number
    /** From 1 for Monday to 7 for Sunday. */
    weekday: number
}

const HOUR = 3_600_000

/** What a clock shows in a time zone, as `America/New_York`. Make it once: finding out about a zone takes a while. */
export function clockIn(timezone: string): (time: number) => Clock {
    const format = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    })
    // The clocks change at full hours, so all minutes of one hour are this far from the same offset.
    const offsets = new Map<number, number>()

    return time => {
        const hour = Math.floor(time / HOUR)
        let offset = offsets.get(hour)
        if (offset === undefined) {
            const parts = Object.fromEntries(
                format
                    .formatToParts(hour * HOUR)
                    .map(({ type, value }) => [type, Number(value)]),
            )
            offset =
                Date.UTC(
                    parts.year ?? 0,
                    (parts.month ?? 1) - 1,
                    parts.day ?? 1,
                    parts.hour ?? 0,
                    parts.minute ?? 0,
                ) -
                hour * HOUR
            offsets.set(hour, offset)
        }
        const there = new Date(time + offset)

        return {
            day: there.toISOString().slice(0, 10),
            hour: there.getUTCHours(),
            minute: there.getUTCMinutes(),
            weekday: there.getUTCDay() || 7,
        }
    }
}

/** The minute of the day of a time, as `09:30`, or `NaN`. */
export function minuteOf(time: string): number {
    const [, hour, minute] = /^(\d{1,2}):(\d{2})$/.exec(time) ?? []

    return Number(hour) * 60 + Number(minute)
}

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

    return ({ time }) => found.get(time) ?? []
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
