// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { AccountBook, type LiveStream } from '@traderspost/accounts'
import type { TradersPostClient } from '@traderspost/sdk'
import { afterEach, expect, test, vi } from 'vitest'
import { ACCOUNT, LONG, orderWith } from '../../accounts/test/orders.ts'
import { Button, OpenOrdersTable, PositionsTable } from '../src/index.ts'

afterEach(cleanup)

function bookWith(parts: Partial<AccountBook>): AccountBook {
    const book = new AccountBook(
        {} as TradersPostClient,
        {
            trading: new Set(),
            quotes: () => () => {},
        } as unknown as LiveStream,
    )
    book.account = ACCOUNT

    return Object.assign(book, { read: 'ready' }, parts)
}

test('a click on a row opens it, and one on its button or symbol does not', async () => {
    const [onOpen, onSymbol, onClose] = [vi.fn(), vi.fn(), vi.fn()]
    render(
        <PositionsTable
            book={bookWith({ positions: new Map([['AAPL', LONG]]) })}
            onOpen={onOpen}
            onSymbol={onSymbol}
            actions={() => <Button onClick={onClose}>Close</Button>}
        />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await userEvent.click(screen.getByRole('button', { name: /^AAPL/ }))
    expect(onClose).toHaveBeenCalledOnce()
    expect(onSymbol).toHaveBeenCalledWith(LONG)
    expect(onOpen).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('cell', { name: 'Long' }))
    expect(onOpen).toHaveBeenCalledWith(LONG)
})

test('shows what is filled of an order, and names it as the app says', () => {
    render(
        <OpenOrdersTable
            book={bookWith({
                orders: new Map([
                    [
                        'order',
                        orderWith({ filledQuantity: '4', limitPrice: '99' }),
                    ],
                ]),
            })}
            nameOf={() => 'Take profit'}
        />,
    )

    expect(screen.getByRole('cell', { name: '4 of 10' })).toBeTruthy()
    expect(screen.getByRole('cell', { name: 'Take profit' })).toBeTruthy()
})

test('says what is the matter in place of a list', async () => {
    const { rerender } = render(<PositionsTable book={bookWith({})} />)
    expect(screen.getByText('No open positions')).toBeTruthy()

    rerender(<PositionsTable book={bookWith({ read: 'loading' })} />)
    expect(screen.getByText('Loading')).toBeTruthy()

    const load = vi.fn()
    rerender(<PositionsTable book={bookWith({ read: 'failed', load })} />)
    expect(screen.getByText(/could not be loaded/)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(load).toHaveBeenCalledOnce()
})
