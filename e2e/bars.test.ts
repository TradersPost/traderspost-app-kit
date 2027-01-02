// The bars that stay in the browser, which are for one person only.
import { expect, type Page, test } from '@playwright/test'
import type * as Runner from '@traderspost/runner'

const PAGE = 'http://127.0.0.1:8897/'

/** Does one thing with the bars of somebody, in a store that stays in the page. Gives the time of the bar that was read. */
const ask = (
    page: Page,
    owner: string,
    what: 'read' | 'write' | 'clear',
    isNew = false,
): Promise<number | null> =>
    page.evaluate(
        async ([owner, what, isNew]) => {
            const from = '/@id/@traderspost/runner'
            const { PageBars } = (await import(from)) as typeof Runner
            const all = window as unknown as Record<string, Runner.PageBars>
            if (isNew || all[owner] === undefined) {
                all[owner] = new PageBars(owner)
            }
            const store = all[owner]
            if (what === 'clear') {
                await store.clear()
            } else if (what === 'write') {
                const column = new Float64Array([7])
                await store.write('AAPL', {
                    bars: {
                        times: column,
                        opens: column,
                        highs: column,
                        lows: column,
                        closes: column,
                        volumes: column,
                    },
                    from: 0,
                    isFirst: true,
                    readAt: 1,
                })
            }

            return (await store.read('AAPL'))?.bars.times[0] ?? null
        },
        [owner, what, isNew] as const,
    )

test('nobody gets the bars of somebody else, in another tab neither', async ({
    page,
    context,
}) => {
    await page.goto(PAGE)
    expect(await ask(page, 'one', 'write')).toBe(7)
    const other = await context.newPage()
    await other.goto(PAGE)
    expect(await ask(other, 'one', 'read')).toBe(7)
    expect(await ask(other, 'two', 'read')).toBeNull()
    // The first tab does not know yet that somebody else is here.
    expect(await ask(page, 'one', 'write')).toBeNull()
    expect(await ask(other, 'two', 'read')).toBeNull()
    expect(await ask(other, 'two', 'write')).toBe(7)
    expect(await ask(page, 'one', 'clear')).toBeNull()
    expect(await ask(other, 'two', 'read')).toBe(7)
})

test('what is written after the sign-out does not stay', async ({ page }) => {
    await page.goto(PAGE)
    expect(await ask(page, 'one', 'write')).toBe(7)
    expect(await ask(page, 'one', 'clear')).toBeNull()
    expect(await ask(page, 'one', 'write')).toBeNull()
    expect(await ask(page, 'one', 'read', true)).toBeNull()
    expect(await ask(page, 'one', 'write')).toBe(7)
})
