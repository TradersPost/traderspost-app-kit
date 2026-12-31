import { expect, test } from 'vitest'
import { scalable } from '../src/svg.ts'

test('a logo can be drawn in any size', () => {
    expect(scalable('<svg width="180px" height="90"><g/></svg>')).toBe(
        '<svg viewBox="0 0 180 90" width="180px" height="90"><g/></svg>',
    )
    const whole = '<svg viewBox="0 0 2 2" width="1" height="1"></svg>'
    expect(scalable(whole)).toBe(whole)
    expect(scalable('<svg stroke-width="2"></svg>')).toBe(
        '<svg stroke-width="2"></svg>',
    )
})
