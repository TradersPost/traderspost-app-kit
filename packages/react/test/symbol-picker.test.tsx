// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import type { Instrument } from '@traderspost/accounts'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ACCOUNT } from '../../accounts/test/orders.ts'
import { SymbolPicker } from '../src/SymbolPicker.tsx'

const row = (symbol: string): Instrument => ({
    symbol,
    assetClass: 'us_equity',
    about: `About ${symbol}`,
})
const onPick = vi.fn()
const find = vi.fn(async (text: string) =>
    ['AAPL', 'AMZN', 'MSFT']
        .filter(symbol => symbol.startsWith(text.toUpperCase()))
        .map(row),
)

beforeEach(() => {
    onPick.mockClear()
    Element.prototype.scrollIntoView = () => {}
    render(
        <SymbolPicker
            account={ACCOUNT}
            symbol="AAPL"
            find={find}
            onPick={onPick}
        />,
    )
})
afterEach(cleanup)

const box = () => screen.getByRole('combobox', { name: 'Symbol' })

test('is picked from with the keyboard', async () => {
    await userEvent.click(box())
    await userEvent.keyboard('a')
    await screen.findByRole('option', { name: /AMZN/ })
    await vi.waitFor(() =>
        expect(screen.getAllByRole('option')).toHaveLength(2),
    )
    await userEvent.keyboard('{ArrowDown}{Enter}')

    expect(onPick).toHaveBeenCalledExactlyOnceWith(row('AMZN'))
    expect(screen.queryByRole('listbox')).toBeNull()
})

test('takes what was typed faster than the suggestions came', async () => {
    await userEvent.click(box())
    await userEvent.keyboard('ms{Enter}')

    expect(onPick).toHaveBeenCalledExactlyOnceWith(row('MSFT'))
})

test('says when there is nothing, and closes without a choice', async () => {
    await userEvent.click(box())
    await userEvent.keyboard('zz')
    await screen.findByText(/Nothing in Paper starts with/)
    await userEvent.keyboard('{Escape}')

    expect(onPick).not.toHaveBeenCalled()
    expect((box() as HTMLInputElement).value).toBe('AAPL')
})
