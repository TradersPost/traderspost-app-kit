import { expect, test } from 'vitest'
import { randomFrom } from '../src/luck.ts'
import { clean } from '../src/numbers.ts'

test('is the same as twelve digits written out', () => {
    const random = randomFrom(1)
    const values = [0, 0.1 + 0.2, 1, 9.999999999995, 99.9999999999999, 1e12]
    for (let index = 0; index < 200_000; index += 1) {
        const value = (random() - 0.5) * 10 ** Math.floor(random() * 16 - 3)
        values.push(value, Math.round(value * 100) / 100)
        // Right in the middle of two.
        values.push((Math.floor(random() * 1e12) + 0.5) / 1e10)
    }
    const wrong = values.filter(
        value => clean(value) !== Number(value.toPrecision(12)),
    )
    expect(wrong).toEqual([])
    expect(clean(Number.NaN)).toBeNaN()
    expect(clean(Infinity)).toBe(Infinity)
})
