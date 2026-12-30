import { expect, test } from 'vitest'
import { choiceAt } from '../src/choosing.ts'

const NAMES = ['Alpaca', 'Apex', 'Tradier']

test('a key opens a closed list at the one that is chosen', () => {
    expect(choiceAt('ArrowDown', NAMES, null, 2)).toEqual({ at: 2 })
    expect(choiceAt('Enter', NAMES, null, -1)).toEqual({ at: 0 })
})

test('the arrows stay in the list, and Enter chooses', () => {
    expect(choiceAt('ArrowDown', NAMES, 2, 0)).toEqual({ at: 2 })
    expect(choiceAt('ArrowUp', NAMES, 0, 0)).toEqual({ at: 0 })
    expect(choiceAt('End', NAMES, 0, 0)).toEqual({ at: 2 })
    expect(choiceAt(' ', NAMES, 1, 0)).toEqual({ chosen: 1 })
})

test('a letter goes to the next name with it, and round again', () => {
    expect(choiceAt('a', NAMES, 0, 0)).toEqual({ at: 1 })
    expect(choiceAt('A', NAMES, 1, 0)).toEqual({ at: 0 })
    expect(choiceAt('x', NAMES, 1, 0)).toBeNull()
    expect(choiceAt('Tab', NAMES, 1, 0)).toBeNull()
})
