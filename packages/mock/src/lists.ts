// How the API gives a list: page by page, with the fields that were asked for, and of a range of days.
import { isoDay } from './hours.ts'
import { now } from './market.ts'
import { invalid, Problem } from './problem.ts'

const DAY = 86_400_000
const TIMEZONE = 'America/New_York'
const MOST = 100

/** A whole number between two others. */
export function numberOf(
    query: URLSearchParams,
    name: string,
    { least = 1, most, usual }: { least?: number; most: number; usual: number },
): number {
    const given = query.get(name)
    const number = Number(given ?? usual)
    if (!Number.isInteger(number) || number < least || number > most) {
        throw invalid(name, `It must be between ${least} and ${most}.`)
    }

    return number
}

export const listOf = (query: URLSearchParams, name: string): string[] =>
    query.get(name)?.split(',').filter(Boolean) ?? []

/** The place where a page starts. An app cannot read it, so that it does not count on what is in it. */
const cursorAt = (place: number): string =>
    Buffer.from(`mock:${place}`).toString('base64url')

function placeOf(cursor: string | null): number {
    if (cursor === null) {
        return 0
    }
    const [, place] =
        /^mock:(\d+)$/.exec(Buffer.from(cursor, 'base64url').toString()) ?? []
    if (place === undefined) {
        throw new Problem(
            400,
            'invalid_cursor',
            'The cursor is not one of this list.',
        )
    }

    return Number(place)
}

export function pageOf<Item extends object>(
    items: readonly Item[],
    query: URLSearchParams,
) {
    const limit = numberOf(query, 'limit', { most: MOST, usual: 25 })
    const start = placeOf(query.get('cursor'))
    const end = start + limit
    const hasMore = end < items.length

    return {
        data: withFields(items.slice(start, end), query),
        pagination: {
            limit,
            has_more: hasMore,
            next_cursor: hasMore ? cursorAt(end) : null,
        },
    }
}

/** Only the fields that were asked for. The id is always there. */
function withFields<Item extends object>(
    items: Item[],
    query: URLSearchParams,
): Partial<Item>[] {
    const fields = listOf(query, 'fields')
    const [first] = items
    if (fields.length === 0 || first === undefined) {
        return items
    }
    const unknown = fields.find(field => !(field in first))
    if (unknown !== undefined) {
        throw invalid('fields', `There is no field "${unknown}".`)
    }

    return items.map(
        item =>
            Object.fromEntries(
                Object.entries(item).filter(
                    ([field]) => field === 'id' || fields.includes(field),
                ),
            ) as Partial<Item>,
    )
}

// ------------------------------------------------------------------------------------------------------------ filters

/** What of an item each filter looks at. */
export type Filters<Item> = Record<
    string,
    (item: Item, wanted: string) => boolean
>

/** Those that fit everything that is asked. */
export const fitting = <Item>(
    items: readonly Item[],
    query: URLSearchParams,
    filters: Filters<Item>,
): Item[] =>
    items.filter(item =>
        Object.entries(filters).every(([name, fits]) => {
            const wanted = query.get(name)

            return wanted === null || wanted === '' || fits(item, wanted)
        }),
    )

/** Whether a field is what is asked for. */
export const same =
    <Item>(field: keyof Item) =>
    (item: Item, wanted: string): boolean =>
        String(item[field]) === wanted

/** Whether a text has in it what is asked for. */
export const holds =
    <Item>(field: keyof Item) =>
    (item: Item, wanted: string): boolean =>
        String(item[field] ?? '')
            .toLowerCase()
            .includes(wanted.toLowerCase())

// -------------------------------------------------------------------------------------------------------------- dates

const newYork = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
})
/** The day and the hour of a moment in New York. */
export const clockOf = (at: string | number): { day: string; hour: number } => {
    const [day = '', hour = '0'] = newYork.format(new Date(at)).split(', ')

    return { day, hour: Number(hour) }
}

export const shifted = (day: string, by: number): string =>
    isoDay(Date.parse(day) + by * DAY)
export const weekdayOf = (day: string): number => new Date(day).getUTCDay()

/** The date, or null when it is none. */
export function dateOf(query: URLSearchParams, name: string): string | null {
    const given = query.get(name)
    if (
        given !== null &&
        !(/^\d{4}-\d\d-\d\d$/.test(given) && !Number.isNaN(Date.parse(given)))
    ) {
        throw invalid(name, 'It must be a date, as 2026-03-20.')
    }

    return given
}

/** The first and the last day of a range by its name, or of the two days that are given. */
export function rangeOf(
    query: URLSearchParams,
    usual = 'today',
): [from: string, to: string] {
    const today = clockOf(now()).day
    const start = dateOf(query, 'start_date')
    const end = dateOf(query, 'end_date')
    const name = query.get('date_range')
    if (name === 'custom' && (start === null || end === null)) {
        throw invalid('date_range', 'A custom range needs both of its days.')
    }
    if (start !== null || end !== null) {
        return [start ?? '0000-01-01', end ?? today]
    }
    const [year = 0, month = 0] = today.split('-').map(Number)
    const sunday = shifted(today, -weekdayOf(today))
    const firstOf = (months: number) =>
        isoDay(Date.UTC(year, month - 1 + months, 1))
    const quarter = -((month - 1) % 3)
    const ranges: Record<string, [string, string]> = {
        today: [today, today],
        yesterday: [shifted(today, -1), shifted(today, -1)],
        this_week: [sunday, today],
        last_week: [shifted(sunday, -7), shifted(sunday, -1)],
        this_month: [firstOf(0), today],
        last_month: [firstOf(-1), shifted(firstOf(0), -1)],
        this_quarter: [firstOf(quarter), today],
        last_quarter: [firstOf(quarter - 3), shifted(firstOf(quarter), -1)],
        this_year: [`${year}-01-01`, today],
        last_year: [`${year - 1}-01-01`, `${year - 1}-12-31`],
        all_time: ['0000-01-01', today],
        ...Object.fromEntries(
            [7, 30, 60, 90].map(days => [
                `last_${days}_days`,
                [shifted(today, 1 - days), today] as [string, string],
            ]),
        ),
    }
    const range = ranges[name ?? usual]
    if (range === undefined) {
        throw invalid('date_range', 'There is no such range.')
    }

    return range
}

/** Whether a moment is in the days or between the moments that are asked for. Without either, every one is. */
export function isAsked(query: URLSearchParams): (at: string) => boolean {
    const momentOf = (name: string): number | null => {
        const given = query.get(name)
        if (given !== null && Number.isNaN(Date.parse(given))) {
            throw invalid(name, 'It must be a date, or a date with a time.')
        }

        return given === null ? null : Date.parse(given)
    }
    const start = momentOf('start')
    const end = momentOf('end')
    if (query.get('date_range') === 'custom' && (start ?? end) === null) {
        throw invalid('date_range', 'A custom range needs a start and an end.')
    }
    if ((start ?? end) !== null) {
        // A day without a time is all of that day.
        const last = query.get('end')?.includes('T') ? 0 : DAY - 1

        return at => {
            const moment = Date.parse(at)

            return moment >= (start ?? 0) && moment <= (end ?? Infinity) + last
        }
    }
    if (!query.has('date_range')) {
        return () => true
    }
    const [from, to] = rangeOf(query)

    return at => {
        const { day } = clockOf(at)

        return day >= from && day <= to
    }
}
