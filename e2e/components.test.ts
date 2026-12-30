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
    await chain
        .getByTitle(/^Buy AAPL .* call/)
        .first()
        .click()
    await expect(chain).toBeHidden()
    await expect(page.getByLabel('Limit price')).not.toHaveValue('')
})
