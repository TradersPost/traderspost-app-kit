// @vitest-environment jsdom
import { getNativeIndicator } from '@luxalgo/vela'
import { expect, test } from 'vitest'
import { addIndicators, type OwnIndicator } from '../src/index.ts'
import { seriesOf } from '../src/indicators.ts'

const bars = [1, 2, 3].map(close => ({
    time: close * 60_000,
    open: close,
    high: close,
    low: close,
    close,
    volume: 1,
}))
const double: OwnIndicator = {
    name: 'Double',
    inputs: {
        by: { kind: 'number', default: 2, min: 1, label: 'Times' },
        way: { kind: 'choice', default: 'up', choices: ['up', 'down'] },
    },
    place: 'below',
    lines: { line: { color: '#ffffff' }, bars: { look: 'histogram' } },
    start: ({ by }: { by: number }) => {
        let seen = 0

        return ({ close }) => {
            seen += 1

            return { line: close * by, bars: seen < 2 ? Number.NaN : seen }
        }
    },
}

const valuesOf = (series: ReturnType<typeof seriesOf>[number] | undefined) =>
    series !== undefined && 'points' in series
        ? series.points.map(point => 'value' in point && point.value)
        : []

test('an indicator is in the list with its settings, until it is taken out', () => {
    const remove = addIndicators({ double })
    const known = getNativeIndicator('own.double')

    expect(known).toMatchObject({ title: 'Double', paneHint: 'new' })
    expect(known?.defaultInputs()).toEqual({ by: 2, way: 'up' })
    expect(known?.inputsSchema()).toMatchObject([
        { key: 'by', title: 'Times', type: 'float', defval: 2, min: 1 },
        { key: 'way', type: 'string', options: ['up', 'down'] },
    ])
    remove()
    expect(getNativeIndicator('own.double')).toBeUndefined()
})

test('each line has a point for each bar, and a gap where there is no number', () => {
    const [line, histogram] = seriesOf('own.double', double, bars, { by: 3 })

    expect(line).toMatchObject({ kind: 'line', style: { color: '#ffffff' } })
    expect(valuesOf(line)).toEqual([3, 6, 9])
    expect(histogram?.kind).toBe('histogram')
    expect(valuesOf(histogram)).toEqual([null, 2, 3])
})
