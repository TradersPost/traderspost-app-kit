import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import * as analytics from '../src/analytics.ts'
import * as backtest from '../src/backtest.ts'
import * as chart from '../src/chart.ts'
import * as parts from '../src/index.ts'
import * as orders from '../src/orders.ts'

const ROOT = join(import.meta.dirname, '../../..')
const components = Object.keys({
    ...parts,
    ...orders,
    ...chart,
    ...analytics,
    ...backtest,
}).filter(name => /^[A-Z][a-z]/.test(name))

test.each(['README.md', 'docs/components.md'])(
    '%s lists every component',
    file => {
        const text = readFileSync(join(ROOT, file), 'utf8')
        expect(
            components.filter(name => !text.includes(`\`${name}\``)),
        ).toEqual([])
    },
)
