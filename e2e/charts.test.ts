import { expect, type Page, test } from '@playwright/test'
import type { page as Shown } from './page/main.ts'

declare global {
    interface Window {
        page: typeof Shown
    }
}

type Symbol = 'AAPL' | 'BTC-USD'

/** Where the middle of a label or a button of a chart is, once it is drawn. `isExit` is the × of a position, and else what is dragged. */
async function find(page: Page, symbol: Symbol, isExit: boolean) {
    const place = () =>
        page.evaluate(
            ([symbol, isExit]) => {
                const { overlay } = window.page.charts[symbol]
                const box = document
                    .getElementById(symbol)
                    ?.getBoundingClientRect()
                if (box === undefined) {
                    return null
                }
                for (let y = box.top; y < box.bottom; y += 4) {
                    for (let x = box.left; x < box.right; x += 6) {
                        const at = { clientX: x + 6, clientY: y }
                        const part = overlay.handleAt(at)
                        if (
                            part !== undefined &&
                            (isExit
                                ? part.exit?.position !== undefined
                                : part.order !== undefined)
                        ) {
                            return { x: at.clientX, y }
                        }
                    }
                }

                return null
            },
            [symbol, isExit] as const,
        )
    await expect.poll(place).not.toBeNull()

    return (await place()) ?? { x: 0, y: 0 }
}

const asked = (page: Page) => page.evaluate(() => window.page.asked)

test.beforeEach(async ({ page }) => {
    await page.goto('/')
    for (const symbol of ['AAPL', 'BTC-USD'] as const) {
        await expect
            .poll(() =>
                page.evaluate(
                    symbol =>
                        window.page?.charts[symbol].overlay.candles()?.candles
                            .length ?? 0,
                    symbol,
                ),
            )
            .toBeGreaterThan(10)
    }
})

test('two charts of one page each have their own trades', async ({ page }) => {
    const aapl = await find(page, 'AAPL', true)
    await page.mouse.move(aapl.x, aapl.y)

    await expect(page.locator('#AAPL')).toHaveAttribute(
        'data-trade-pointer',
        'exit',
    )
    await expect(page.locator('#BTC-USD')).not.toHaveAttribute(
        'data-trade-pointer',
        'exit',
    )
    await page.mouse.click(aapl.x, aapl.y)
    const btc = await find(page, 'BTC-USD', true)
    await page.mouse.click(btc.x, btc.y)

    expect(await asked(page)).toEqual(['close AAPL', 'close BTC-USD'])
})

test('an order that is dragged asks the page, and changes nothing itself', async ({
    page,
}) => {
    const sent: string[] = []
    page.on('request', request => {
        if (!['GET', 'OPTIONS'].includes(request.method())) {
            sent.push(`${request.method()} ${new URL(request.url()).pathname}`)
        }
    })
    const from = await find(page, 'BTC-USD', false)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x, from.y + 40, { steps: 4 })
    await page.mouse.up()

    await expect
        .poll(() => asked(page))
        .toEqual([expect.stringMatching(/^edit BTC-USD \d+(\.\d+)?$/)])
    expect(sent).toEqual([])
})
