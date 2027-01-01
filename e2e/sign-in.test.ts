// The example of the sign-in in a browser, against the mock.
import { expect, type Page, test } from '@playwright/test'

const APP = 'http://127.0.0.1:8895/'

const status = (page: Page) => page.getByRole('status')

async function signIn(page: Page, at = APP): Promise<void> {
    await page.goto(at)
    await page.getByRole('button', { name: 'Sign in to TradersPost' }).click()
    await page.getByRole('link', { name: 'Allow' }).click()
    await expect(status(page)).toHaveText('You are signed in.')
}

test('signs in, comes back to what was linked, and stays for a reload', async ({
    page,
}) => {
    await signIn(page, `${APP}?symbol=AAPL#orders`)
    await expect(page.getByRole('listitem')).not.toHaveCount(0)
    expect(page.url()).toBe(`${APP}?symbol=AAPL#orders`)

    await page.reload()
    await expect(status(page)).toHaveText('You are signed in.')
})

test('starts at once when it is opened to sign in, and only once', async ({
    page,
}) => {
    await page.goto(`${APP}?symbol=AAPL&iss=http://127.0.0.1:8894#orders`)
    await page.getByRole('link', { name: 'Refuse' }).click()
    await expect(status(page)).toHaveText('You did not allow access.')
    expect(page.url()).toBe(`${APP}?symbol=AAPL#orders`)

    await page.goto(`${APP}?iss=http://127.0.0.1:8894`)
    await page.getByRole('link', { name: 'Allow' }).click()
    await expect(status(page)).toHaveText('You are signed in.')
})

test('does not go to an API that is not its own', async ({ page }) => {
    await page.goto(`${APP}?iss=https://evil.example`)

    await expect(status(page)).toHaveText('You are not signed in.')
})

test('says when it was not allowed', async ({ page }) => {
    await page.goto(APP)
    await page.getByRole('button', { name: 'Sign in to TradersPost' }).click()
    await page.getByRole('link', { name: 'Refuse' }).click()

    await expect(status(page)).toHaveText('You did not allow access.')
    expect(page.url()).toBe(APP)
})

test('a copy of the tab is not signed in, and the first one stays', async ({
    page,
}) => {
    await signIn(page)
    const opened = page.waitForEvent('popup')
    await page.evaluate(() => void window.open(location.href))

    await expect(status(await opened)).toHaveText('You are not signed in.')
    await page.reload()
    await expect(status(page)).toHaveText('You are signed in.')
})

test('signs out, here and at TradersPost', async ({ page }) => {
    await signIn(page)
    const revoked = page.waitForRequest(/\/oauth\/revoke$/)
    await page.getByRole('button', { name: 'Sign out' }).click()

    await revoked
    await expect(status(page)).toHaveText('You are not signed in.')
})

test('asks again when the sign-in was ended somewhere else', async ({
    page,
}) => {
    await signIn(page)
    // As when it is ended in the account settings.
    await page.route('**/v1/connection-accounts*', route =>
        route.fulfill({
            status: 401,
            headers: { 'Access-Control-Allow-Origin': '*' },
            json: { status: 401, code: 'unauthorized', title: 'Unauthorized' },
        }),
    )
    await page.reload()

    await expect(status(page)).toHaveText('You are not signed in.')
})
