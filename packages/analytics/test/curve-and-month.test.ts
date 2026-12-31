import { expect, test } from 'vitest'
import { curveOf, scaleOf } from '../src/curve.ts'
import { monthOf, shiftMonth } from '../src/month.ts'

const point = (period: string, net: number, total: number) => ({
    period,
    tradeCount: 2,
    netPnl: String(net),
    grossPnl: String(net),
    cumulativePnl: String(total),
})

test('the line has zero in it, and says how far it is below its highest', () => {
    const { points, zero, ticks } = curveOf(
        [
            point('2026-01-05', 300, 300),
            point('2026-01-06', -420, -120),
            point('2026-01-07', 220, 100),
        ],
        900,
        100,
    )

    expect(points.map(({ x }) => x)).toEqual([300, 600, 900])
    expect(points.map(({ below }) => below)).toEqual([0, -420, -200])
    expect(ticks.map(({ value }) => value)).toEqual([
        300, 200, 100, 0, -100, -200,
    ])
    expect(zero).toBeCloseTo((300 / 500) * 100)
    expect(points[0]?.y).toBeLessThan(zero)
    expect(points[1]?.y).toBeGreaterThan(zero)
})

test('days and hours without trades take the room they had', () => {
    const xOf = (...periods: string[]) =>
        curveOf(
            periods.map(period => point(period, 1, 1)),
            1_000,
            100,
        ).points.map(({ x }) => Math.round(x))

    expect(xOf('2026-11-23', '2026-12-30')).toEqual([26, 1_000])
    expect(
        xOf(
            '2026-01-05 10:00:00',
            '2026-01-05 11:00:00',
            '2026-01-05 14:00:00',
        ),
    ).toEqual([200, 400, 1_000])
})

test('bars share one zero, and use all the room there is', () => {
    const { zero, sizeOf } = scaleOf([300, -100])

    expect(zero).toBe(25)
    expect([sizeOf(300), sizeOf(-100)]).toEqual([75, 25])
    expect(scaleOf([5, 10]).zero).toBe(0)
})

test('a line on which nothing was made is flat, and can be drawn', () => {
    const { points, zero } = curveOf([point('2026-01-05', 0, 0)], 100, 100)

    expect(points[0]?.y).toBe(zero)
    expect(Number.isFinite(zero)).toBe(true)
})

test('a month has whole weeks from Sunday, and what each of them made', () => {
    const day = (date: string, net: number, count: number) => ({
        startDate: date,
        endDate: date,
        tradeCount: count,
        netPnl: String(net),
        grossPnl: String(net),
    })
    const month = monthOf('2026-02', [
        day('2026-02-02', 50, 1),
        day('2026-02-06', -20, 3),
        day('2026-02-10', -5, 1),
    ])

    // February 2026 starts on a Sunday and has 28 days.
    expect(month.weeks).toHaveLength(4)
    expect(month.weeks[0]).toMatchObject({ net: 30, trades: 4 })
    expect(month.weeks[2]?.net).toBeNull()
    expect(month).toMatchObject({ net: 25, trades: 5, won: 1, lost: 2 })
    expect(monthOf('2026-01', []).weeks[0]?.days.slice(0, 5)).toEqual([
        null,
        null,
        null,
        null,
        { date: '2026-01-01', result: null },
    ])
})

test('months go over the end of a year', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
})
