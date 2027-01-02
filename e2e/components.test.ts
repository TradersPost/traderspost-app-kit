import { expect, test } from '@playwright/test'

const PAGE = 'http://127.0.0.1:8893'

/** Without the theme it is an app with a look of its own, and the last one resets everything, as Tailwind does. */
const RESET =
    '@layer base { * { margin: 0; padding: 0; border: 0 solid; } button, input, select { font: inherit; color: inherit; background: transparent; } }'

for (const [name, address, css] of [
    ['with the theme', PAGE, ''],
    ['without the theme', `${PAGE}/?theme=none`, ''],
    ['after a reset', `${PAGE}/?theme=none`, RESET],
] as const) {
    test(`the components keep their look ${name}`, async ({ page }) => {
        await page.goto(address)
        if (css !== '') {
            await page.addStyleTag({ content: css })
        }
        const form = page.getByRole('form', { name: 'Order form' })
        const send = form.getByRole('button', { name: /^Review/ })
        await expect(send).toHaveCSS('background-color', 'rgb(6, 122, 103)')
        await form.getByText('Sell', { exact: true }).click()
        await expect(send).toHaveCSS('background-color', 'rgb(201, 40, 58)')
        await expect(send).toHaveCSS('color', 'rgb(255, 255, 255)')
        await expect(
            page.getByRole('row', { name: /AAPL/ }).first(),
        ).toBeVisible()
        expect(
            await page.evaluate(
                () =>
                    document.documentElement.scrollWidth -
                    document.documentElement.clientWidth,
            ),
        ).toBe(0)
    })
}

test('an option is picked from its chain into the form', async ({ page }) => {
    await page.goto(PAGE)
    await page.getByRole('button', { name: 'Options' }).click()
    const chain = page.getByRole('dialog', { name: 'AAPL options' })
    // The contracts are there a moment before their prices, and one without a price leaves the limit empty.
    await chain
        .getByTitle(/^Buy AAPL .* call/)
        .filter({ hasText: /\d/ })
        .first()
        .click()
    await expect(chain).toBeHidden()
    await expect(page.getByLabel('Limit price')).not.toHaveValue('')
})

test('an order that fills and a price that is reached are told', async ({
    page,
}) => {
    await page.goto(PAGE)
    const news = page.locator('.tp-signal')
    await page
        .getByRole('form', { name: 'Order form' })
        .getByRole('button', { name: /^Review/ })
        .click()
    await page
        .getByRole('dialog')
        .getByRole('button', { name: /^(Buy|Send)/ })
        .click()
    await expect(news).toContainText('Bought 10 AAPL')

    await page.getByRole('button', { name: 'Set an alert' }).click()
    const dialog = page.getByRole('dialog', { name: 'Price alert: AAPL' })
    // What is opened after it is over the news.
    expect(
        await page
            .getByLabel('News of your orders and alerts')
            .evaluate(node => node.matches(':popover-open')),
    ).toBe(false)
    await dialog.getByRole('textbox').fill('400')
    await dialog.getByRole('button', { name: 'Set alert' }).click()
    await expect(dialog).toContainText('AAPL rises to 400.00')

    // The price passed another one while the page was closed.
    await page.evaluate(() => {
        const kept = JSON.parse(localStorage['traderspost-alerts'])
        kept[0].price = 1
        localStorage['traderspost-alerts'] = JSON.stringify(kept)
    })
    await page.reload()
    await expect(news).toContainText('AAPL rose to 1.00')
    await page.getByRole('button', { name: /^Dismiss/ }).click()
    await expect(news).toHaveCount(0)
})

test('news on a phone is not over the buttons of a dialog', async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(PAGE)
    await page
        .getByRole('form', { name: 'Order form' })
        .getByRole('button', { name: /^Review/ })
        .click()
    const send = page
        .getByRole('dialog')
        .getByRole('button', { name: /^(Buy|Send)/ })
    const buttons = await send.boundingBox()
    await send.click()
    const news = page.locator('.tp-signal')
    await expect(news).toContainText('Bought 10 AAPL')
    const box = await news.boundingBox()

    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThan(buttons?.y ?? 0)
})

test('both switches of the theme on a page show what is chosen', async ({
    page,
}) => {
    await page.goto(PAGE)
    await page.getByRole('button', { name: 'Settings' }).click()
    const dark = page.getByLabel('Dark')
    await expect(dark).toHaveCount(2)
    await expect(dark.first()).toBeChecked()
    await expect(dark.last()).toBeChecked()
})

test('the light theme colors the page and stays', async ({ page }) => {
    await page.goto(PAGE)
    const body = page.locator('body')
    // By the keyboard: the page grows while its data loads, and a click could miss.
    await page.getByRole('radio', { name: 'Light' }).press('Space')
    await expect(body).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await page.reload()
    await expect(body).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await expect(body).toHaveCSS('color', 'rgb(22, 33, 43)')
})

test('a voice is heard when it is chosen, and stays', async ({ page }) => {
    const loaded: string[] = []
    page.on('request', request => {
        if (/\/(heart|bella|emma|george)[-.]/.test(request.url())) {
            loaded.push(request.url())
        }
    })
    await page.addInitScript(() => {
        const { start } = AudioBufferSourceNode.prototype
        AudioBufferSourceNode.prototype.start = function (...when) {
            document.documentElement.dataset.heard = `${this.buffer?.duration}`
            start.apply(this, when)
        }
    })
    await page.goto(PAGE)
    const voice = page.getByLabel(/^Voice that says/)
    await voice.click()
    await voice.selectOption({ label: 'Emma (British, clear)' })
    await expect(page.locator('html')).toHaveAttribute(
        'data-heard',
        /^[01]\.\d/,
    )
    expect(loaded).toHaveLength(1)
    expect(loaded[0]).toContain('emma')
    await page.reload()
    await expect(voice).toHaveValue('emma')
})

test('the names of the hours do not touch, however narrow their part is', async ({
    page,
}) => {
    await page.goto(PAGE)
    const hours = page.getByRole('region', { name: 'By hour' }).locator('ul')
    await expect(hours.locator('li').first()).toBeVisible()
    for (const count of [7, 11, 24]) {
        for (const width of [300, 380, 420, 600, 800, 900]) {
            const names = await hours.evaluate(
                (list, [count, width]) => {
                    list.style.width = `${width}px`
                    const [first] = list.children
                    while (first && list.children.length < count) {
                        list.append(first.cloneNode(true))
                    }
                    while (list.children.length > count) {
                        list.lastElementChild?.remove()
                    }

                    return [...list.querySelectorAll('small')]
                        .filter(
                            name =>
                                getComputedStyle(name).visibility === 'visible',
                        )
                        .map(name => {
                            // The widest name there is.
                            name.textContent = '10 AM'
                            const text = document.createRange()
                            text.selectNodeContents(name)
                            const { left, right } = text.getBoundingClientRect()

                            return { left, right }
                        })
                },
                [count, width] as const,
            )
            expect(names.length).toBeGreaterThan(2)
            for (const [index, { left }] of names.entries()) {
                expect(
                    left,
                    `${count} hours in ${width} pixels`,
                ).toBeGreaterThan(names[index - 1]?.right ?? -Infinity)
            }
        }
    }
})
