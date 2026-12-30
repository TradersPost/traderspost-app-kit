// @vitest-environment jsdom
import './dialogs.ts'
import { cleanup, render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import {
    AccountBook,
    type Capabilities,
    type LiveStream,
} from '@traderspost/accounts'
import type { Trader } from '@traderspost/orders'
import type { TradersPostClient } from '@traderspost/sdk'
import { afterEach, expect, test, vi } from 'vitest'
import { ACCOUNT, LONG, orderWith } from '../../accounts/test/orders.ts'
import { FlattenDialog, OrderDialog, OrderEditor } from '../src/orders.ts'

afterEach(cleanup)

const book = () => {
    const one = new AccountBook(
        {} as TradersPostClient,
        {
            trading: new Set(),
            quotes: () => () => {},
        } as unknown as LiveStream,
    )
    one.account = ACCOUNT

    return one
}
const capabilities = {
    editable: () => ['limitPrice'],
    durations: () => ['day'],
} as unknown as Capabilities
const traderWith = (parts: object) =>
    ({ exitOf: () => null, ...parts }) as unknown as Trader
const none = () => {}

test('an open order can be edited and canceled, and one that is over cannot', async () => {
    const [cancel, onEdit] = [vi.fn(), vi.fn()]
    const order = orderWith({ limitPrice: '99' })
    const shared = {
        book: book(),
        trader: traderWith({ cancel }),
        capabilities,
        onOrder: none,
        onEdit,
        onClose: none,
    }
    const { rerender } = render(<OrderDialog {...shared} order={order} />)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel order' }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(cancel).toHaveBeenCalledWith(order)
    expect(onEdit).toHaveBeenCalledWith(order)

    rerender(
        <OrderDialog {...shared} order={orderWith({ status: 'filled' })} />,
    )
    expect(screen.queryByRole('button', { name: 'Cancel order' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()
})

test('a change goes to the review, and none is sent when nothing changed', async () => {
    const [modify, onClose] = [vi.fn(), vi.fn()]
    const order = orderWith({ limitPrice: '99' })
    render(
        <OrderEditor
            order={order}
            book={book()}
            trader={traderWith({ modify })}
            capabilities={capabilities}
            onClose={onClose}
        />,
    )
    const review = () =>
        userEvent.click(screen.getByRole('button', { name: 'Review change' }))
    await review()
    expect(screen.getByRole('alert').textContent).toBe(
        'Nothing is changed yet.',
    )
    expect(onClose).not.toHaveBeenCalled()

    const price = screen.getByRole('textbox')
    await userEvent.clear(price)
    await userEvent.type(price, '98.5')
    await review()
    expect(modify).toHaveBeenCalledExactlyOnceWith(order, {
        limitPrice: '98.5',
    })
})

test('says what each account holds before they are closed', async () => {
    const onAnswer = vi.fn()
    const held = Object.assign(book(), {
        read: 'ready',
        positions: new Map([['AAPL', LONG]]),
        orders: new Map([['order', orderWith({})]]),
    })
    const unread = Object.assign(book(), {
        account: { ...ACCOUNT, key: 'other', label: 'Other' },
        read: 'failed',
    })
    render(
        <FlattenDialog
            title="Flatten all"
            text="Everything is closed."
            books={[held, unread]}
            onAnswer={onAnswer}
        />,
    )
    expect(screen.getByText(/10 AAPL and 1 open order/)).toBeTruthy()
    expect(screen.getByText('What it holds is not known')).toBeTruthy()

    await userEvent.click(screen.getByRole('button', { name: 'Go back' }))
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(false)
})
