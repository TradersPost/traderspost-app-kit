// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import type { Account } from '@traderspost/accounts'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ACCOUNT } from '../../accounts/test/orders.ts'
import { AccountMenu } from '../src/AccountMenu.tsx'
import { CONNECT_PAGE } from '../src/brokers.ts'

const accountWith = (label: string, parts: Partial<Account> = {}): Account => ({
    ...ACCOUNT,
    key: label,
    label,
    ...parts,
})
const PAPER = accountWith('Alpaca Paper', { broker: 'Alpaca' })
const FIRM = accountWith('Some Firm', {
    broker: 'Some Firm',
})
const LIVE = accountWith('Coinbase Live', {
    mode: 'live',
    broker: 'Coinbase',
})
const onChoose = vi.fn()

beforeEach(() => {
    onChoose.mockClear()
    Element.prototype.scrollIntoView = () => {}
    render(
        <AccountMenu
            accounts={[PAPER, FIRM, LIVE]}
            chosen={PAPER}
            onChoose={onChoose}
        />,
    )
})
afterEach(cleanup)

const menu = () => screen.getByRole('combobox', { name: 'Account' })

test('shows the logo of each broker', async () => {
    expect(menu().querySelector('img')?.src).toContain('/Alpaca.svg')
    await userEvent.click(menu())

    const [live, paper, firm] = await screen.findAllByRole('option')
    expect(live?.querySelector('img')?.src).toContain('/Coinbase.svg')
    expect(paper?.getAttribute('aria-selected')).toBe('true')
    expect(firm?.querySelector('img')?.src).toContain('/Some%20Firm.svg')
})

test('is chosen from with the pointer', async () => {
    await userEvent.click(menu())
    await userEvent.click(
        await screen.findByRole('option', { name: 'Coinbase Live' }),
    )

    expect(onChoose).toHaveBeenCalledExactlyOnceWith(LIVE)
    expect(screen.queryByRole('listbox')).toBeNull()
})

/** The one the keyboard is at. */
const at = (name: string) =>
    vi.waitFor(() =>
        expect(document.activeElement).toBe(
            screen.getByRole('option', { name }),
        ),
    )

test('is chosen from with the keyboard', async () => {
    await userEvent.tab()
    // Opens at the one that is chosen, with the live ones above it.
    await userEvent.keyboard('{ArrowDown}')
    await at('Alpaca Paper')
    await userEvent.keyboard('{ArrowUp}')
    await at('Coinbase Live')
    await userEvent.keyboard('{Enter}')
    expect(onChoose).toHaveBeenLastCalledWith(LIVE)
    await vi.waitFor(() => expect(document.activeElement).toBe(menu()))

    await userEvent.keyboard('{ArrowDown}')
    await at('Alpaca Paper')
    await userEvent.keyboard('s')
    await at('Some Firm')
    await userEvent.keyboard('{Enter}')
    expect(onChoose).toHaveBeenLastCalledWith(FIRM)
})

test('closes without a choice', async () => {
    await userEvent.click(menu())
    await at('Alpaca Paper')
    await userEvent.keyboard('{ArrowDown}{Escape}')
    await vi.waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    await vi.waitFor(() => expect(document.activeElement).toBe(menu()))

    await userEvent.click(menu())
    await at('Alpaca Paper')
    await userEvent.click(document.body)
    await vi.waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    expect(onChoose).not.toHaveBeenCalled()
})

test('opens the page to connect another broker, and keeps the account', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    await userEvent.click(menu())
    await userEvent.click(
        await screen.findByRole('option', { name: 'Connect another broker' }),
    )

    expect(open).toHaveBeenCalledExactlyOnceWith(
        CONNECT_PAGE,
        '_blank',
        'noreferrer',
    )
    expect(onChoose).not.toHaveBeenCalled()
    expect(menu().textContent).toContain('Alpaca Paper')
})

test('adds an account when none is chosen', async () => {
    render(
        <AccountMenu
            name="Add account"
            accounts={[PAPER, LIVE]}
            chosen={null}
            onChoose={onChoose}
        />,
    )
    const add = screen.getByRole('combobox', { name: 'Add account' })
    expect(add.textContent).toContain('Add account')
    await userEvent.click(add)
    await userEvent.click(
        await screen.findByRole('option', { name: 'Alpaca Paper' }),
    )
    expect(onChoose).toHaveBeenCalledExactlyOnceWith(PAPER)
    // It can be chosen again.
    expect(add.textContent).toContain('Add account')
    expect(add.textContent).not.toContain('Alpaca')
})
