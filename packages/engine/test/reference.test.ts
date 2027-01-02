import { expect, test } from 'vitest'
import * as engine from '../src/index.ts'
import * as indicators from '../src/indicators.ts'
import { referenceOf } from './reference.ts'

/** What 60 strategies made, as the engine of version 0.5.0 had it. Only a change that is meant to give other results may change one. */
const BEFORE = `
    6ef3e309c577 aaebac16b173 4e81a8aae2f6 5c0be5880fa0 4da90a7043be 19a6a7c465a5 391ae58a6491 05c0bba524ee 2d74d86e2a1c a7b05f50e8d1
    bb6f77661106 6a64e2d9fd35 a77f656a4cae a6894d81f71c 9ebb1ffed0e1 0f77f31cb312 c568f4f80058 81a15ca85be9 ef35e534c5a0 841ff4e37aad
    2802a031378c 947161f861b4 d2639e171644 3756a8f0b118 8883e06b1180 03525dc4e21d 76c4b5a3d1c3 36dead689d1a 84c34a98a518 f830c4a2a8dc
    677b65787103 775c04c3d132 a11b36bce0f9 6c727014e71c 7391ace96524 a9faf42051f7 34aee366717c 07aaef502cc2 0a0143965ebe d7d3377e61f3
    a633ed68738b e70dd2dce621 c9e53c834dc4 c95ada3f67ac 6896d9ea4707 30f05b0d1419 cbfdac952ca4 5ce530f9c4c7 d0e0059c2285 1f976f221e38
    32f48351c8e7 16088c0a4c2c 415140a7759e af50d1f56abd 5dd7c24fd2f1 645c389cf4a2 cb63a426a83c 7d8cdc6a49f3 9bf45cc4f12c ff897d0b3d1e
`
    .trim()
    .split(/\s+/)

test.each(BEFORE.map((text, index) => [index + 1, text]))(
    'strategy %i makes the same as before, to the last digit',
    (seed, text) => {
        expect(referenceOf(Number(seed), engine, indicators)).toBe(text)
    },
)
