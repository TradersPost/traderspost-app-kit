// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import type { AccountBook, Portfolio, Total } from '@traderspost/accounts'
import { afterEach, expect, test } from 'vitest'
import { ACCOUNT } from '../../accounts/test/orders.ts'
import { Totals } from '../src/Totals.tsx'

afterEach(cleanup)

const bookWith = (label: string, state: string, now: object | null) =>
    ({
        account: { ...ACCOUNT, label },
        balance: { state, now },
    }) as unknown as AccountBook
const total: Total = {
    currency: 'USD',
    accounts: [ACCOUNT],
    value: 1234.5,
    day: -10,
    dayPercent: -0.8,
    open: 5,
    dayWithout: [],
    openWithout: [{ ...ACCOUNT, label: 'Second' }],
}
const textOf = (books: AccountBook[], totals: Total[]) =>
    render(
        <Totals
            portfolio={{ totals: () => totals } as unknown as Portfolio}
            books={books}
        />,
    ).container.textContent

test('shows no sum while one balance is on its way', () => {
    expect(
        textOf(
            [bookWith('A', 'ready', {}), bookWith('B', 'loading', null)],
            [total],
        ),
    ).toBe('')
})

test('says which account is not in the sum', () => {
    const text = textOf(
        [bookWith('A', 'ready', {}), bookWith('B', 'failed', null)],
        [total],
    )

    expect(text).toContain('$1,234.50')
    expect(text).toContain('−$10.00 −0.80%')
    expect(text).toContain('Open profit is without Second.')
    expect(text).toContain('Not in this total: B.')
})
