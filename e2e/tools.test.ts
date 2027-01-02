import { expect, type Page, test } from '@playwright/test'
import type {} from './charts.test.ts'

// Nothing here trades, so that these can run beside each other.
test.describe.configure({ mode: 'parallel' })

const COMPONENTS = 'http://127.0.0.1:8893'

async function ready(page: Page, symbol = 'AAPL'): Promise<void> {
    await expect
        .poll(() =>
            page.evaluate(
                name =>
                    window.page?.charts[name as 'AAPL'].overlay.candles()
                        ?.candles.length ?? 0,
                symbol,
            ),
        )
        .toBeGreaterThan(10)
}

test('a chart is as the person left it after a reload', async ({ page }) => {
    await page.goto('/')
    await ready(page)
    await page.evaluate(() => {
        const { tools } = window.page.charts.AAPL
        tools.add('rsi')
        const [volume] = tools.indicators
        tools.remove(volume?.id ?? '')
        tools.setStyle('line')
        tools.compare({ symbol: 'NVDA', assetClass: 'us_equity' })
    })
    await page.reload()
    await ready(page)
    const seen = await page.evaluate(() => {
        const { tools } = window.page.charts.AAPL

        return {
            style: tools.style,
            scale: tools.scale,
            indicators: tools.indicators.map(({ title }) => title),
            compared: tools.compared.map(({ symbol }) => symbol),
            other: window.page.charts['BTC-USD'].tools.indicators.length,
        }
    })
    expect(seen).toEqual({
        style: 'line',
        scale: 'percent',
        indicators: ['Relative Strength Index'],
        compared: ['NVDA'],
        other: 1,
    })
    // The scale goes back once nothing is compared.
    expect(
        await page.evaluate(() => {
            const { tools } = window.page.charts.AAPL
            tools.remove(tools.compared[0]?.id ?? '')

            return tools.scale
        }),
    ).toBe('price')
})

test('a compared symbol does not change the price of the charted one', async ({
    page,
}) => {
    await page.goto('/')
    await ready(page)
    const price = () =>
        page.evaluate(() =>
            Number(window.page.charts.AAPL.quote.text?.price.replace(',', '')),
        )
    await expect.poll(price).toBeGreaterThan(0)
    const before = await price()
    await page.evaluate(() =>
        window.page.charts.AAPL.tools.compare({
            symbol: 'BTC-USD',
            assetClass: 'crypto',
        }),
    )
    await page.waitForTimeout(3_000)
    expect(Math.abs((await price()) - before)).toBeLessThan(before / 10)
})

test('the suggestions fit in the comparison', async ({ page }) => {
    await page.goto(COMPONENTS)
    await page
        .locator('[data-part^="ChartStage"]')
        .getByRole('button', { name: 'Compare' })
        .click()
    const dialog = page.getByRole('dialog', { name: 'Compare' })
    await expect(dialog.getByRole('listbox')).toBeVisible()
    expect(
        await dialog.evaluate(node => [
            node.scrollWidth - node.clientWidth,
            node.scrollHeight - node.clientHeight,
        ]),
    ).toEqual([0, 0])
})

test('a drawing belongs to its symbol', async ({ page }) => {
    await page.goto('/')
    await ready(page)
    const drawn = () =>
        page.evaluate(
            () =>
                window.page.charts.AAPL.tools.vela?.drawings.all().length ?? -1,
        )
    const show = (symbol: string) =>
        page.evaluate(
            symbol =>
                window.page.charts.AAPL.choose({
                    ticker: { symbol, assetClass: 'us_equity', about: '' },
                }),
            symbol,
        )
    await page.evaluate(() => {
        const vela = window.page.charts.AAPL.tools.vela
        vela?.drawings.add('hline', {
            anchors: [{ time: Date.now(), price: 345 }],
        })
    })
    expect(await drawn()).toBe(1)
    await show('NVDA')
    await expect.poll(drawn).toBe(0)
    await show('AAPL')
    await expect.poll(drawn).toBe(1)
    await page.reload()
    await ready(page)
    await expect.poll(drawn).toBe(1)
})

test('while the past is replayed there is nothing to trade on, and the price goes on', async ({
    page,
}) => {
    // Its market is always open, whenever this test runs.
    await page.goto('/')
    await ready(page, 'BTC-USD')
    const handles = () =>
        page.evaluate(() => {
            const box = document
                .getElementById('BTC-USD')
                ?.getBoundingClientRect()
            const { overlay } = window.page.charts['BTC-USD']
            for (let y = box?.top ?? 0; y < (box?.bottom ?? 0); y += 4) {
                for (let x = box?.left ?? 0; x < (box?.right ?? 0); x += 6) {
                    if (overlay.handleAt({ clientX: x, clientY: y })) {
                        return true
                    }
                }
            }

            return false
        })
    await expect.poll(handles).toBe(true)
    await page.evaluate(() => {
        const { replay } = window.page.charts['BTC-USD'].tools

        return replay.start(Date.now() - 24 * 60 * 60 * 1000)
    })
    const replay = () =>
        page.evaluate(() => {
            const { state, at, remaining } =
                window.page.charts['BTC-USD'].tools.replay

            return { state, at, remaining }
        })
    await expect.poll(async () => (await replay()).state).toBe('on')
    await expect.poll(handles).toBe(false)
    const { at, remaining } = await replay()
    await page.evaluate(() => window.page.charts['BTC-USD'].tools.replay.step())
    const next = await replay()
    expect(next.at).toBeGreaterThan(at ?? 0)
    expect(next.remaining).toBeLessThan(remaining)

    const version = () =>
        page.evaluate(() => window.page.charts['BTC-USD'].quote.version)
    const before = await version()
    await expect.poll(version, { timeout: 10_000 }).toBeGreaterThan(before)

    await page.evaluate(() => window.page.charts['BTC-USD'].tools.replay.stop())
    await expect.poll(handles).toBe(true)
})

test('the toolbar and its keys do what they say', async ({ page }) => {
    await page.goto(COMPONENTS)
    const stage = page.locator('[data-part^="ChartStage"]')
    await expect(stage.locator('canvas').first()).toBeVisible()
    await stage
        .locator('.tp-stage-chart')
        .click({ position: { x: 500, y: 60 } })
    await page.keyboard.press('/')
    const dialog = page.getByRole('dialog', { name: 'Indicators' })
    await dialog.getByRole('searchbox').fill('macd')
    await dialog
        .getByRole('button', { name: /^MACD\s*Add/ })
        .first()
        .click()
    await expect(
        dialog.getByRole('button', { name: 'Hide MACD' }),
    ).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()

    const saved = page.waitForEvent('download')
    await stage.getByRole('button', { name: 'Save a picture' }).click()
    expect((await saved).suggestedFilename()).toMatch(/^AAPL .*\.png$/)

    await stage.getByRole('button', { name: 'Replay' }).click()
    await expect(stage).toContainText('Click the bar to start from')
    await page.keyboard.press('Escape')
    await expect(stage).not.toContainText('Click the bar')
    await stage.getByRole('button', { name: 'Full screen' }).click()
    await expect
        .poll(() => page.evaluate(() => document.fullscreenElement !== null))
        .toBe(true)
})

test('several charts stay after a reload, each with its own timeframe', async ({
    page,
}) => {
    await page.goto(COMPONENTS)
    const grid = page.locator('[data-part^="ChartGridView"]')
    await expect(grid.locator('.tp-grid-one')).toHaveCount(2)
    await grid
        .getByRole('radio', { name: 'Four charts' })
        .check({ force: true })
    await expect(grid.locator('.tp-grid-one')).toHaveCount(4)
    await page.reload()
    await expect(grid.locator('.tp-grid-one')).toHaveCount(4)
    await expect(grid.locator('.tp-grid-name').nth(1)).toContainText('1h')
    await grid.locator('.tp-grid-name').nth(1).click()
    await expect(grid.locator('.tp-grid-one').nth(1)).toHaveAttribute(
        'data-active',
        'true',
    )
})
