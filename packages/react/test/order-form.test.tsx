// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import {
    type Account,
    AccountBook,
    type Capabilities,
    type LiveStream,
} from '@traderspost/accounts'
import { Ticket, type Trader } from '@traderspost/orders'
import type { BrokerCapabilities, TradersPostClient } from '@traderspost/sdk'
import { StrictMode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ACCOUNT } from '../../accounts/test/orders.ts'
import { OrderForm } from '../src/OrderForm.tsx'

const FULL = {
    supportedOrderTypes: ['market', 'limit', 'trailing_stop'],
    timeInForces: ['day', 'gtc'],
    defaultTimeInForce: 'day',
    bracketOrdersEnabled: true,
    extendedHours: false,
} as unknown as BrokerCapabilities
const AAPL = { symbol: 'AAPL', assetClass: 'us_equity', about: '' } as const
const order = vi.fn()
const onAllow = vi.fn()

beforeEach(() => {
    order.mockClear()
    onAllow.mockClear()
})
afterEach(cleanup)

/** The form for AAPL at 100, at a broker that can do this. */
async function open(
    can: Partial<BrokerCapabilities> = {},
    account: Account = ACCOUNT,
): Promise<Ticket> {
    const book = new AccountBook(
        {} as TradersPostClient,
        {
            trading: new Set(),
            quotes: () => () => {},
        } as unknown as LiveStream,
    )
    book.account = account
    const ticket = new Ticket({
        book,
        trader: { order } as unknown as Trader,
        capabilities: {
            of: async () => ({ ...FULL, ...can }),
        } as unknown as Capabilities,
        priceOf: () => 100,
        pointValueOf: () => 1,
    })
    render(
        <StrictMode>
            <OrderForm ticket={ticket} book={book} onAllow={onAllow} />
        </StrictMode>,
    )
    await act(() => ticket.trade(AAPL))

    return ticket
}

const field = (name: string) =>
    screen.getByRole<HTMLInputElement>('textbox', { name })

test('sends what is typed to the review', async () => {
    await open()
    await userEvent.selectOptions(
        screen.getByRole('combobox', { name: 'Order type' }),
        'limit',
    )
    await userEvent.type(field('Limit price'), '99.5')
    await userEvent.type(field('Quantity'), '10')
    await userEvent.click(screen.getByRole('radio', { name: 'Sell' }))
    await userEvent.click(
        screen.getByRole('button', { name: 'Review sell order' }),
    )

    expect(order).toHaveBeenCalledOnce()
    expect(order.mock.calls[0]?.[0]).toMatchObject({
        side: 'sell',
        orderType: 'limit',
        limitPrice: '99.5',
        quantity: '10',
    })
})

test('works out the quantity until the person types one', async () => {
    await open()
    await userEvent.type(field('Stop loss'), '98')
    await userEvent.type(field('Or risk at most'), '100')
    expect(field('Quantity').value).toBe('50')

    // Without the risk the size stays.
    await userEvent.clear(field('Or risk at most'))
    expect(field('Quantity').value).toBe('50')

    await userEvent.type(field('Or risk at most'), '10')
    expect(field('Quantity').value).toBe('5')
    await userEvent.type(field('Quantity'), '7')
    expect(field('Quantity').value).toBe('57')
    expect(field('Or risk at most').value).toBe('')
})

test('takes no prices of one symbol along to another', async () => {
    const ticket = await open()
    await userEvent.type(field('Quantity'), '10')
    await userEvent.type(field('Stop loss'), '98')
    await act(() => ticket.trade({ ...AAPL, symbol: 'MSFT' }))

    expect(field('Quantity').value).toBe('')
    expect(field('Stop loss').value).toBe('')
})

test('cannot be sent from an account that may not trade', async () => {
    await open({}, { ...ACCOUNT, mode: 'live', canTrade: false })

    expect(screen.getByText(/may not trade with real money/)).toBeTruthy()
    await userEvent.click(
        screen.getByRole('button', { name: 'Sign in again to allow it' }),
    )
    expect(onAllow).toHaveBeenCalledOnce()
    expect(
        screen
            .getByRole('button', { name: 'Review buy order' })
            .closest('fieldset:disabled'),
    ).not.toBeNull()
})

test('a field is focused each time it is asked for', async () => {
    const ticket = await open()
    for (const _ of ['once', 'again']) {
        await act(async () => ticket.ask('loss'))
        expect(document.activeElement).toBe(field('Stop loss'))
        await act(async () => field('Quantity').focus())
    }
})
