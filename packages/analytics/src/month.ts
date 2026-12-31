import type { AnalyticsCalendarPeriod } from '@traderspost/sdk'

export interface Day {
    /** As `2026-01-31`. */
    date: string
    /** Null on a day without a closed trade. */
    result: AnalyticsCalendarPeriod | null
}

export interface Week {
    /** Sunday to Saturday. Null is a day of another month. */
    days: (Day | null)[]
    /** Of its days in this month. Null without a closed trade. */
    net: number | null
    trades: number
}

export interface Month {
    weeks: Week[]
    net: number | null
    trades: number
    /** How many days made money, and how many lost some. */
    won: number
    lost: number
}

/** A month as a calendar shows it. `month` is as `2026-01`, and `periods` are its days. */
export function monthOf(
    month: string,
    periods: AnalyticsCalendarPeriod[],
): Month {
    const [year = 0, number = 1] = month.split('-').map(Number)
    const count = new Date(Date.UTC(year, number, 0)).getUTCDate()
    const before = new Date(Date.UTC(year, number - 1, 1)).getUTCDay()
    const results = new Map(periods.map(one => [one.startDate, one]))
    const days: (Day | null)[] = Array.from(
        { length: Math.ceil((before + count) / 7) * 7 },
        (_, index) => {
            const day = index - before + 1
            if (day < 1 || day > count) {
                return null
            }
            const date = `${month}-${String(day).padStart(2, '0')}`

            return { date, result: results.get(date) ?? null }
        },
    )
    const sum = (some: (Day | null)[]) => {
        const nets = some.flatMap(day =>
            day?.result ? [Number(day.result.netPnl)] : [],
        )

        return {
            net:
                nets.length === 0 ? null : nets.reduce((all, one) => all + one),
            trades: some.reduce(
                (all, day) => all + (day?.result?.tradeCount ?? 0),
                0,
            ),
        }
    }
    const isOn = (test: (net: number) => boolean) =>
        days.filter(day => day?.result && test(Number(day.result.netPnl)))
            .length

    return {
        weeks: Array.from({ length: days.length / 7 }, (_, index) => {
            const week = days.slice(index * 7, index * 7 + 7)

            return { days: week, ...sum(week) }
        }),
        ...sum(days),
        won: isOn(net => net > 0),
        lost: isOn(net => net < 0),
    }
}

/** The month so many later, or earlier with less than zero. */
export function shiftMonth(month: string, by: number): string {
    const [year = 0, number = 1] = month.split('-').map(Number)

    return new Date(Date.UTC(year, number - 1 + by, 1))
        .toISOString()
        .slice(0, 7)
}
