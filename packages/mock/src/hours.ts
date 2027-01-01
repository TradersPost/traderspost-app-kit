// When each market is open: stocks with their holidays and early closes, futures and forex from Sunday to Friday, and crypto always.

const MINUTE = 60_000
const DAY = 1_440 * MINUTE

/** From when to when something trades. */
export interface Hours {
    open: number
    close: number
}

export interface StockDay {
    /** Before the market opens, from four in the morning. */
    pre: Hours
    core: Hours
    /** After it closes, until eight in the evening. */
    post: Hours
    closesEarly: boolean
}

export const dayOf = (at: number): number => Math.floor(at / DAY) * DAY
export const isoDay = (at: number): string =>
    new Date(at).toISOString().slice(0, 10)
const weekdayOf = (day: number): number => new Date(day).getUTCDay()
const isWeekend = (day: number): boolean => [0, 6].includes(weekdayOf(day))

const clock = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    hourCycle: 'h23',
    hour: 'numeric',
    timeZoneName: 'longOffset',
})
const offsets = new Map<number, number>()

/** The hours that New York is behind on a day. */
function offsetOf(day: number): number {
    const known = offsets.get(day)
    if (known !== undefined) {
        return known
    }
    const text = clock
        .formatToParts(day + DAY / 2)
        .find(({ type }) => type === 'timeZoneName')?.value
    const offset = -Number(text?.slice(3, 6) ?? -5)
    offsets.set(day, offset)

    return offset
}

/** The moment it is so many minutes after midnight in New York. */
export const inNewYork = (day: number, minutes: number): number =>
    day + (offsetOf(day) * 60 + minutes) * MINUTE

/** The day it is in New York. */
export const newYorkDay = (at: number): number =>
    dayOf(at - offsetOf(dayOf(at)) * 60 * MINUTE)

// ------------------------------------------------------------------------------------------------------------- stocks

/** The day of a week, such as the third Monday of January. A negative count starts at the end of the month. */
function nth(
    year: number,
    month: number,
    weekday: number,
    count: number,
): number {
    if (count < 0) {
        const last = Date.UTC(year, month + 1, 0)

        return last - ((weekdayOf(last) - weekday + 7) % 7) * DAY
    }
    const first = Date.UTC(year, month, 1)

    return (
        first + (((weekday - weekdayOf(first) + 7) % 7) + 7 * (count - 1)) * DAY
    )
}

/** Two days before Easter, by the rule of the calendar. */
function goodFriday(year: number): number {
    const century = Math.floor(year / 100)
    const moon =
        (19 * (year % 19) +
            century -
            Math.floor(century / 4) -
            Math.floor((century - Math.floor((century + 8) / 25) + 1) / 3) +
            15) %
        30
    const week =
        (32 +
            2 * (century % 4) +
            2 * Math.floor((year % 100) / 4) -
            moon -
            (year % 4)) %
        7
    const late = Math.floor(((year % 19) + 11 * moon + 22 * week) / 451)
    const days = moon + week - 7 * late + 114

    return Date.UTC(year, Math.floor(days / 31) - 1, (days % 31) + 1) - 2 * DAY
}

/** A holiday at the weekend is kept on the Friday before it or the Monday after it. */
function kept(year: number, month: number, date: number): number {
    const day = Date.UTC(year, month, date)
    const shift = { 6: -1, 0: 1 }[weekdayOf(day)] ?? 0

    return day + shift * DAY
}

const holidays = new Map<number, Set<number>>()

/** The days on which the stock market stays closed, by its usual rules. */
function holidaysOf(year: number): Set<number> {
    const known = holidays.get(year)
    if (known !== undefined) {
        return known
    }
    const newYear = Date.UTC(year, 0, 1)
    const days = new Set([
        // The only one that is not made up for on the Friday before.
        ...(weekdayOf(newYear) === 6 ? [] : [kept(year, 0, 1)]),
        nth(year, 0, 1, 3),
        nth(year, 1, 1, 3),
        goodFriday(year),
        nth(year, 4, 1, -1),
        kept(year, 5, 19),
        kept(year, 6, 4),
        nth(year, 8, 1, 1),
        nth(year, 10, 4, 4),
        kept(year, 11, 25),
    ])
    holidays.set(year, days)

    return days
}

const isHoliday = (day: number): boolean =>
    holidaysOf(new Date(day).getUTCFullYear()).has(day)

/** The day before Independence Day and Christmas, and the one after Thanksgiving. */
function closesEarly(day: number): boolean {
    const year = new Date(day).getUTCFullYear()

    return [
        Date.UTC(year, 6, 3),
        nth(year, 10, 4, 4) + DAY,
        Date.UTC(year, 11, 24),
    ].includes(day)
}

const stockDays = new Map<number, StockDay | null>()

/** When stocks trade on a day, or null on a weekend and a holiday. */
export function stockDayOf(day: number): StockDay | null {
    const known = stockDays.get(day)
    if (known !== undefined) {
        return known
    }
    const isEarly = closesEarly(day)
    const at = (minutes: number) => inNewYork(day, minutes)
    const open = at(570)
    const close = at(isEarly ? 780 : 960)
    const hours =
        isWeekend(day) || isHoliday(day)
            ? null
            : {
                  pre: { open: at(240), close: open },
                  core: { open, close },
                  post: { open: close, close: at(isEarly ? 1_020 : 1_200) },
                  closesEarly: isEarly,
              }
    stockDays.set(day, hours)

    return hours
}

// ------------------------------------------------------------------------------------------------------- every market

/** When a market trades on a day of it. A day of futures and of forex starts the evening before. */
export function hoursOf(
    assetClass: string,
    day: number,
    isExtended = false,
): Hours | null {
    switch (assetClass) {
        case 'crypto':
            return { open: day, close: day + DAY }
        case 'futures':
        case 'forex':
            return isWeekend(day)
                ? null
                : {
                      open: inNewYork(
                          day - DAY,
                          assetClass === 'futures' ? 1_080 : 1_020,
                      ),
                      close: inNewYork(day, 1_020),
                  }
        default: {
            const hours = stockDayOf(day)

            return hours === null
                ? null
                : isExtended
                  ? { open: hours.pre.open, close: hours.post.close }
                  : hours.core
        }
    }
}

/** The moment itself while a market is open, and the last one before it closed otherwise. */
export function lastOpen(
    assetClass: string,
    at: number,
    isExtended = false,
): number {
    if (assetClass === 'crypto') {
        return at
    }
    for (let day = dayOf(at) + DAY; ; day -= DAY) {
        const hours = hoursOf(assetClass, day, isExtended)
        if (hours !== null && at >= hours.open) {
            return Math.min(at, hours.close - 1)
        }
    }
}

/** When a market opens next. */
export function nextOpen(assetClass: string, at: number): number {
    for (let day = dayOf(at); ; day += DAY) {
        const hours = hoursOf(assetClass, day)
        if (hours !== null && hours.open > at) {
            return hours.open
        }
    }
}

/** When a market closes next. */
export function nextClose(assetClass: string, at: number): number {
    for (let day = dayOf(at); ; day += DAY) {
        const hours = hoursOf(assetClass, day)
        if (hours !== null && hours.close > at) {
            return hours.close
        }
    }
}

/** Options expire the day before when their Friday is a holiday. */
export const lastTradingDay = (friday: number): number =>
    isHoliday(friday) ? friday - DAY : friday

/** Five in the afternoon in New York, when a day of trading is over. */
export function endOfSession(at: number): number {
    const today = inNewYork(newYorkDay(at), 1_020)

    return today > at ? today : inNewYork(newYorkDay(at) + DAY, 1_020)
}
