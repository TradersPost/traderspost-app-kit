// The built app in a browser, on invented accounts: the ways through it that have to work.
import { expect, test } from '@playwright/test'

test('signs in, sends an order after a yes, and closes a position', async ({
    page,
}) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => {
        if (message.type() === 'error') {
            errors.push(message.text())
        }
    })

    await page.goto('/?symbol=AAPL&asset-class=us_equity')
    await page.getByRole('button', { name: 'Sign in to TradersPost' }).click()
    await page.getByRole('link', { name: 'Allow' }).click()
    // The market of a stock is closed at night, and the orders are only invented.
    await expect(page.locator('#status')).toHaveText(/^(Live|Market closed)$/)

    const form = page.getByRole('form', { name: 'Order form' })
    await form
        .getByRole('textbox', { name: 'Quantity', exact: true })
        .fill('10')
    await form.getByRole('button', { name: /^Review/ }).click()
    const review = page.getByRole('dialog')
    // Nothing is sent before the person said yes. The page behind an open dialog is hidden from a screen reader.
    const held = page.getByRole('row', { name: /AAPL/, includeHidden: true })
    await expect(held).toContainText('40')
    await review.getByRole('button', { name: /^(Buy|Send)/ }).click()
    await expect(review).toBeHidden()
    await expect(held).toContainText('50')

    await page.getByRole('button', { name: 'Close BTC-USD' }).click()
    await review.getByRole('button', { name: /^(Close|Sell)/ }).click()
    await expect(page.getByRole('row', { name: /BTC-USD/ })).toBeHidden()
    expect(errors).toEqual([])
})
