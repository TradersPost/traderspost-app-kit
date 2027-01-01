// When the markets are open. A test that asks the clock of the mock is right on any day.
import { expect, test } from 'vitest'
import { hoursOf, lastOpen, nextOpen, stockDayOf } from '../src/hours.ts'

const day = (date: string) => stockDayOf(Date.parse(date))
const at = (moment: string) => Date.parse(moment)
const iso = (moment: number) => new Date(moment).toISOString()

test.each([
    ['2026-01-19', 'Martin Luther King Day'],
    ['2026-04-03', 'Good Friday'],
    ['2027-03-26', 'Good Friday'],
    ['2026-07-03', 'Independence Day, which is on a Saturday'],
    ['2026-11-26', 'Thanksgiving'],
    ['2026-12-25', 'Christmas'],
    ['2026-12-26', 'a Saturday'],
])('stocks do not trade on %s, %s', date => {
    expect(day(date)).toBeNull()
})

test('stocks close early on the day after Thanksgiving', () => {
    expect(day('2026-11-27')?.closesEarly).toBe(true)
    expect(iso(day('2026-11-27')?.core.close ?? 0)).toBe(
        '2026-11-27T18:00:00.000Z',
    )
    expect(day('2026-11-30')?.closesEarly).toBe(false)
})

test('the hours go by the clock in New York, in summer and in winter', () => {
    expect(iso(day('2026-07-15')?.core.open ?? 0)).toBe(
        '2026-07-15T13:30:00.000Z',
    )
    expect(iso(day('2026-12-15')?.core.open ?? 0)).toBe(
        '2026-12-15T14:30:00.000Z',
    )
})

test('futures trade around the clock in the week, and coins always', () => {
    const saturday = at('2026-12-26T17:00Z')

    expect(lastOpen('futures', saturday)).toBeLessThan(saturday)
    expect(nextOpen('futures', saturday)).toBe(at('2026-12-27T23:00Z'))
    expect(lastOpen('crypto', saturday)).toBe(saturday)
    expect(hoursOf('futures', at('2026-12-26'))).toBeNull()
})
