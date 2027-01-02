// Takes the pictures of `docs/components.md`, from the page of `npm run example:components`: `npm run screenshots`.
// The first time, run `npx playwright install chromium` before it, or add `-- --chrome` to use the Chrome you have.
// Names after it take only those: `npm run screenshots -- pnl-curve result-dialog`.
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium, type Locator, type Page } from '@playwright/test'

const { values, positionals } = parseArgs({
    options: { chrome: { type: 'boolean', default: false } },
    allowPositionals: true,
})
const isAsked = ([name]: [string, unknown]) =>
    positionals.length === 0 || positionals.includes(name)

const FOLDER = join(import.meta.dirname, '../docs/components')
const PAGE = 'http://127.0.0.1:8893'
/** Of the page around a component. */
const EDGE = 16
/** How much is taken of what is longer than a picture has to be. */
const MOST: Record<string, number> = { 'results-table': 480 }

/** The parts of the page that are taken as they are: the file, and the start of the name above it. */
const PARTS = {
    'order-form': 'OrderForm',
    'tap-switch': 'TapSwitch',
    positions: 'PositionsTable',
    'open-orders': 'OpenOrdersTable',
    'past-orders': 'PastOrdersTable',
    table: 'Table',
    balance: 'BalanceStrip',
    totals: 'Totals',
    'position-card': 'PositionCard',
    accounts: 'AccountLine',
    chart: 'ChartStage',
    'chart-grid': 'ChartGridView',
    'result-filters': 'ResultFilters',
    'result-totals': 'ResultTotals',
    'pnl-curve': 'PnlCurve',
    'pnl-calendar': 'PnlCalendar',
    'breakdown-bars': 'BreakdownBars',
    'hour-bars': 'HourBars',
    'metric-list': 'MetricList',
    'results-table': 'ResultsTable',
    'strategy-fields': 'StrategyFields',
    'test-fields': 'TestFields',
    'rule-fields': 'RuleFields',
    'other-symbols': 'OtherSymbols',
    'performance-chart': 'PerformanceChart',
    'month-table': 'MonthTable',
    'measure-tables': 'MeasureTables',
    'luck-chart': 'LuckChart',
    'test-notes': 'TestNotes',
    general: 'General components',
    buttons: 'Button',
    fields: 'NumberField',
    choices: 'Segments',
    'top-bar': 'TopBar',
    logos: 'Logo',
    small: 'Profit',
    watchlist: 'WatchlistPanel',
    'signal-settings': 'SignalSettings',
    theme: 'ThemeSwitch',
}

/** What is only there after a press: the file, how to open it, and what is taken then, all in one picture. */
const OPENED: Record<
    string,
    [open: (page: Page) => Promise<void>, ...what: string[]]
> = {
    'tap-buttons': [
        page => press(page, 'Turn on one-tap trading'),
        '[data-part=TapButtons]',
    ],
    'account-menu': [
        page =>
            partOf(page, 'AccountMenu')
                .getByRole('combobox', { name: 'Account' })
                .click(),
        '.tp-account',
        '[role=listbox]',
    ],
    'symbol-picker': [
        page => partOf(page, 'SymbolPicker').getByRole('combobox').fill('a'),
        '.tp-symbols',
        '.tp-symbols-list',
    ],
    'action-menu': [page => press(page, 'More: AAPL'), '[role=menu]'],
    alert: [
        async page => {
            await press(page, 'Set an alert')
            const dialog = page.locator('[role=dialog]')
            for (const price of ['400', '250']) {
                await dialog.getByRole('textbox').fill(price)
                await dialog.getByRole('button', { name: 'Set alert' }).click()
            }
        },
        '[role=dialog]',
    ],
    signals: [
        async page => {
            await partOf(page, 'OrderForm')
                .getByRole('button', { name: /^Review/ })
                .click()
            await page
                .locator('[role=dialog]')
                .getByRole('button', { name: /^(Buy|Send)/ })
                .click()
            await page.locator('.tp-signal').first().waitFor()
        },
        '.tp-signals',
    ],
    'chart-toolbar': [async () => {}, '[data-part^=ChartStage] .tp-tools'],
    indicators: [
        async page => {
            await press(page, 'Indicators')
            const dialog = page.locator('[role=dialog]')
            for (const name of [/^Exponential Moving/, /^Relative Strength/]) {
                await dialog.getByRole('button', { name }).first().click()
            }
        },
        '[role=dialog]',
    ],
    compare: [
        async page => {
            await press(page, 'Compare')
            const box = page.locator('[role=dialog]').getByRole('combobox')
            for (const symbol of ['NVDA', 'MSFT']) {
                await box.fill(symbol)
                await page
                    .getByRole('option', { name: new RegExp(`^${symbol}`) })
                    .first()
                    .click()
            }
        },
        '[role=dialog]',
    ],
    settings: [page => press(page, 'Settings'), '[role=dialog]'],
    replay: [
        async page => {
            await press(page, 'Replay')
            await page
                .locator('[data-part^=ChartStage] .tp-stage-chart')
                .click({ position: { x: 600, y: 150 } })
            await press(page, 'Next bar')
        },
        '[data-part^=ChartStage]',
    ],
    review: [page => press(page, 'Close all'), '[role=dialog]'],
    flatten: [page => press(page, 'Flatten'), '[role=dialog]'],
    'option-chain': [page => press(page, 'Options'), '[role=dialog]'],
    symbol: [page => press(page, 'Symbol'), '[role=dialog]'],
    dialog: [page => press(page, 'A dialog of your own'), '[role=dialog]'],
    order: [openOrder, '[role=dialog]'],
    study: [
        async page => {
            const panel = partOf(page, 'StudyPanel')
            await panel.getByRole('button', { name: /^Try all/ }).click()
            await panel.getByText('Its neighbors').first().waitFor()
        },
        '[data-part=StudyPanel]',
    ],
    'result-dialog': [
        async page => {
            await partOf(page, 'ResultsTable')
                .locator('tbody tr')
                .first()
                .click()
        },
        '[role=dialog]',
    ],
    'order-editor': [
        async page => {
            await openOrder(page)
            await page
                .locator('[role=dialog]')
                .getByRole('button', { name: 'Edit' })
                .click()
        },
        '[role=dialog]',
    ],
}

/** Pages of their own, and how high they are. */
const PAGES = { 'sign-in': 720, waiting: 320 }
/** The whole page in light colors. */
const LIGHT_HEIGHT = 900

/** Without the names of the parts, and with nothing behind what is open. */
const PLAIN = `.title { visibility: hidden; }
body:has([role=dialog], [role=menu], .tp-signal) #page { visibility: hidden; }
[role=dialog], [role=menu], .tp-signals { visibility: visible; }
[data-slot=dialog-overlay] { display: none; }
body:has([role=listbox]) section:not(:has([aria-expanded=true])) { visibility: hidden; }`

function openOrder(page: Page): Promise<void> {
    return partOf(page, 'OpenOrdersTable').getByText('AAPL').click()
}
const partOf = (page: Page, name: string): Locator =>
    page.locator(`[data-part^="${name}"]`).first()
const press = (page: Page, name: string): Promise<void> =>
    page.getByRole('button', { name, exact: true }).first().click()

/** Until the logos are there, and the prices and the fade of a dialog. */
async function settled(page: Page): Promise<void> {
    await page.waitForTimeout(800)
    await page.waitForFunction(() =>
        [...document.images].every(({ complete }) => complete),
    )
}

async function take(
    page: Page,
    name: string,
    ...what: Locator[]
): Promise<void> {
    await settled(page)
    const boxes = await Promise.all(what.map(one => one.boundingBox()))
    const known = boxes.filter(box => box !== null)
    if (known.length < what.length) {
        throw new Error(`Not all of ${name} is on the page.`)
    }
    const x = Math.max(0, Math.min(...known.map(box => box.x)) - EDGE)
    const y = Math.max(0, Math.min(...known.map(box => box.y)) - EDGE)
    const right = Math.max(...known.map(box => box.x + box.width)) + EDGE
    const bottom = Math.max(...known.map(box => box.y + box.height)) + EDGE
    await page.screenshot({
        path: join(FOLDER, `${name}.png`),
        clip: {
            x,
            y,
            width: right - x,
            height: Math.min(
                bottom - y,
                MOST[name] ?? Number.POSITIVE_INFINITY,
            ),
        },
    })
}

await mkdir(FOLDER, { recursive: true })
await import('../examples/components/start.ts')
const browser = await chromium.launch(
    values.chrome ? { channel: 'chrome' } : {},
)
const open = async (query: string, height: number): Promise<Page> => {
    const page = await browser.newPage({
        viewport: { width: 1000, height },
        deviceScaleFactor: 1.5,
        reducedMotion: 'reduce',
    })
    // Without a window the browser refuses notifications, and the page would say so.
    await page.addInitScript(() =>
        Object.defineProperty(Notification, 'permission', { value: 'default' }),
    )
    await page.goto(`${PAGE}/${query}`)
    await page.addStyleTag({ content: PLAIN })

    return page
}

// Higher than most of them.
const all = await open('', 1600)
await all.waitForTimeout(4000)
for (const [name, part] of Object.entries(PARTS).filter(isAsked)) {
    await partOf(all, part).evaluate(one =>
        one.scrollIntoView({ block: 'nearest' }),
    )
    await take(all, name, partOf(all, part))
}
// Each on a page of its own, as one that is open covers the others.
for (const [name, [show, ...what]] of Object.entries(OPENED).filter(isAsked)) {
    const page = await open('', 860)
    await show(page)
    // A list opens below its field, and has to be in the picture whole.
    await page
        .locator(what[0] ?? '')
        .first()
        .evaluate(one => one.scrollIntoView({ block: 'center' }))
    await take(page, name, ...what.map(one => page.locator(one).first()))
    await page.close()
}
for (const [name, height] of Object.entries(PAGES).filter(isAsked)) {
    const page = await open(`?page=${name}`, height)
    await settled(page)
    await page.screenshot({ path: join(FOLDER, `${name}.png`) })
    await page.close()
}
if (isAsked(['light', null])) {
    const light = await open('', LIGHT_HEIGHT)
    await light.addStyleTag({ content: '.title { visibility: visible; }' })
    await light.locator('[data-part=ThemeSwitch]').getByText('Light').click()
    await press(light, 'Set an alert')
    await light.locator('[role=dialog]').getByRole('textbox').fill('346')
    await press(light, 'Set alert')
    await press(light, 'Close the alerts')
    await partOf(light, 'ChartStage').evaluate(one =>
        one.parentElement?.scrollIntoView(),
    )
    await settled(light)
    await light.screenshot({ path: join(FOLDER, 'light.png') })
}
await browser.close()
process.exit()
