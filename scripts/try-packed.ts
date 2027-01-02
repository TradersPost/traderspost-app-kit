// Installs the packages in an empty project as npm would give them to a customer, and uses them there. This finds what the workspace hides:
// a file that is not in the package, a dependency that is not declared, or types that do not resolve.
import { execFileSync } from 'node:child_process'
import {
    cpSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const PACKAGES = [
    'engine',
    'accounts',
    'analytics',
    'runner',
    'chart',
    'orders',
    'ui',
    'react',
    'sign-in',
    'vite',
    'mock',
].map(name => `./packages/${name}`)
const project = mkdtempSync(join(tmpdir(), 'app-kit-'))
const run = (command: string, args: string[], cwd = project) =>
    execFileSync(command, args, {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'inherit'],
        timeout: 120_000,
    })

try {
    const packed = JSON.parse(
        run(
            'npm',
            ['pack', '--json', '--pack-destination', project, ...PACKAGES],
            root,
        ),
    ) as unknown
    const files = (
        Array.isArray(packed) ? packed : Object.values(packed as object)
    ).map(({ filename }: { filename: string }) => filename)
    writeFileSync(
        join(project, 'package.json'),
        JSON.stringify({ name: 'packed', private: true, type: 'module' }),
    )
    run('npm', [
        'install',
        '--no-audit',
        '--no-fund',
        ...files.map(name => `./${name}`),
    ])
    cpSync(join(root, 'examples/portfolio/portfolio.ts'), join(project, 'a.ts'))
    cpSync(join(root, 'examples/order/order.ts'), join(project, 'b.ts'))
    writeFileSync(
        join(project, 'types.ts'),
        `import { Store } from '@traderspost/accounts'
import { orderText } from '@traderspost/accounts/text'
import { Results } from '@traderspost/analytics'
import { resultText } from '@traderspost/analytics/text'
import { TIMEFRAMES, TradingChart } from '@traderspost/chart'
import { marketText } from '@traderspost/chart/text'
import { backtest } from '@traderspost/engine'
import { ema } from '@traderspost/engine/indicators'
import { startMock } from '@traderspost/mock'
import { QuickTrader, Trader } from '@traderspost/orders'
import { reviewOf } from '@traderspost/orders/text'
import { useStore } from '@traderspost/react'
import { PnlCurve } from '@traderspost/react/analytics'
import { ChartStage } from '@traderspost/react/chart'
import { OrderForm, ReviewDialog } from '@traderspost/react/orders'
import { Backtest } from '@traderspost/runner'
import { FileJournal } from '@traderspost/runner/node'
import { StrategyFields } from '@traderspost/react/backtest'
import { Card } from '@traderspost/ui/card'
import { SIMULATED_TEXT } from '@traderspost/runner/text'
import { SignIn } from '@traderspost/sign-in'
import { PaperGate } from '@traderspost/sign-in/node'
import { traderspost } from '@traderspost/vite'

// Types that did not resolve would allow anything.
// @ts-expect-error
export const store: number = new Store()
// @ts-expect-error
export const text: number = orderText
// @ts-expect-error
export const results: number = Results
// @ts-expect-error
export const result: number = resultText
// @ts-expect-error
export const curve: number = PnlCurve
// @ts-expect-error
export const engine: number = backtest
// @ts-expect-error
export const average: string = ema
// @ts-expect-error
export const tried: number = Backtest
// @ts-expect-error
export const simulated: number = SIMULATED_TEXT
// @ts-expect-error
export const fields: number = StrategyFields
// @ts-expect-error
export const card: number = Card
// @ts-expect-error
export const chart: number = TradingChart
// @ts-expect-error
export const journal: number = FileJournal
// @ts-expect-error
export const gate: number = PaperGate
// @ts-expect-error
export const trader: number = Trader
// @ts-expect-error
export const review: number = reviewOf
// @ts-expect-error
export const quick: number = QuickTrader
// @ts-expect-error
export const hook: number = useStore
// @ts-expect-error
export const stage: number = ChartStage
// @ts-expect-error
export const dialog: number = ReviewDialog
// @ts-expect-error
export const form: number = OrderForm
// @ts-expect-error
export const market: number = marketText
// @ts-expect-error
export const plugin: number = traderspost
// @ts-expect-error
export const signIn: number = SignIn
// @ts-expect-error
export const mock: number = startMock
console.log(Object.keys(TIMEFRAMES).length)
`,
    )
    run(join(root, 'node_modules/.bin/tsc'), [
        '--noEmit',
        '--strict',
        '--skipLibCheck',
        '--module',
        'nodenext',
        '--target',
        'es2024',
        '--lib',
        'es2026,dom',
        '--types',
        'node',
        '--typeRoots',
        join(root, 'node_modules/@types'),
        'types.ts',
        'a.ts',
        'b.ts',
    ])
    const table = run('node', ['a.ts', '--once'])
    if (!table.includes('AAPL') || !table.includes('BTC-USD')) {
        throw new Error(`The portfolio has no positions:\n${table}`)
    }
    const order = run('node', ['b.ts', '--yes'])
    if (!order.includes('Order sent: Buy')) {
        throw new Error(`The order was not sent:\n${order}`)
    }
    const styles = join(
        project,
        'node_modules/@traderspost/react/dist/styles.css',
    )
    if (!readFileSync(styles, 'utf8').includes('.tp\\:bg-buy')) {
        throw new Error('The styles have no color for the buy button.')
    }
    const theme = join(project, 'node_modules/@traderspost/ui')
    for (const name of ['theme.css', 'colors.css', 'dist/styles.css']) {
        if (!readFileSync(join(theme, name), 'utf8').includes('--')) {
            throw new Error(`${name} of ui has no colors.`)
        }
    }
    run('npx', ['--no-install', 'traderspost-mock', '--help'])
    console.log(`Installed and used: ${files.join(', ')}`)
} finally {
    rmSync(project, { recursive: true, force: true })
}
