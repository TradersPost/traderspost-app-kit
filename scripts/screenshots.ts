// Takes the pictures of `docs/components.md`, from the page of `npm run example:components`: `npm run screenshots`.
// The first time, run `npx playwright install chromium` before it.
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium, type Locator, type Page } from '@playwright/test'

const FOLDER = join(import.meta.dirname, '../docs/components')
const PAGE = 'http://127.0.0.1:8893'
/** Of the page around a component. */
const EDGE = 16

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
    buttons: 'Button',
    fields: 'NumberField',
    choices: 'Segments',
    'top-bar': 'TopBar',
    logos: 'Logo',
    small: 'Profit',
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
        '.tp-account-menu',
    ],
    'symbol-picker': [
        page => partOf(page, 'SymbolPicker').getByRole('combobox').fill('a'),
        '.tp-symbols',
        '.tp-symbols-list',
    ],
    'action-menu': [page => press(page, 'More: AAPL'), '[role=menu]'],
    review: [page => press(page, 'Close all'), 'dialog[open]'],
    flatten: [page => press(page, 'Flatten'), 'dialog[open]'],
    'option-chain': [page => press(page, 'Options'), 'dialog[open]'],
    symbol: [page => press(page, 'Symbol'), 'dialog[open]'],
    dialog: [page => press(page, 'A dialog of your own'), 'dialog[open]'],
    order: [openOrder, 'dialog[open]'],
    'order-editor': [
        async page => {
            await openOrder(page)
            await page
                .locator('dialog[open]')
                .getByRole('button', { name: 'Edit' })
                .click()
        },
        'dialog[open]',
    ],
}

/** Pages of their own, and how high they are. */
const PAGES = { 'sign-in': 720, waiting: 320 }

/** Without the names of the parts, and with nothing behind what is open. */
const PLAIN = `.title { visibility: hidden; }
#page:has(dialog[open], [role=menu]) { visibility: hidden; }
dialog[open], [role=menu] { visibility: visible; }
#page:has([role=listbox]) section:not(:has([role=listbox])) { visibility: hidden; }`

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
        clip: { x, y, width: right - x, height: bottom - y },
    })
}

await mkdir(FOLDER, { recursive: true })
await import('../examples/components/start.ts')
const browser = await chromium.launch()
const open = async (query: string, height: number): Promise<Page> => {
    const page = await browser.newPage({
        viewport: { width: 1000, height },
        deviceScaleFactor: 1.5,
        reducedMotion: 'reduce',
    })
    await page.goto(`${PAGE}/${query}`)
    await page.addStyleTag({ content: PLAIN })

    return page
}

// As high as all of them, so that nothing has to be scrolled.
const all = await open('', 5000)
await all.waitForTimeout(4000)
for (const [name, part] of Object.entries(PARTS)) {
    await take(all, name, partOf(all, part))
}
// Each on a page of its own, as one that is open covers the others.
for (const [name, [show, ...what]] of Object.entries(OPENED)) {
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
for (const [name, height] of Object.entries(PAGES)) {
    const page = await open(`?page=${name}`, height)
    await settled(page)
    await page.screenshot({ path: join(FOLDER, `${name}.png`) })
    await page.close()
}
await browser.close()
process.exit()
