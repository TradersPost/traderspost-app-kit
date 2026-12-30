import type { AccountBook, Capabilities } from '@traderspost/accounts'
import type { BrokerCapabilities } from '@traderspost/sdk'
import { expect, test, vi } from 'vitest'
import { ACCOUNT } from '../../accounts/test/orders.ts'
import { sizeText, sumsOf, warningText, whyText } from '../src/text.ts'
import { Ticket } from '../src/ticket.ts'
import type { Trader } from '../src/trader.ts'

const AAPL = { symbol: 'AAPL', assetClass: 'us_equity', about: '' } as const
const CAN = {
    supportedOrderTypes: ['market', 'limit'],
    timeInForces: ['day', 'gtc'],
    defaultTimeInForce: 'day',
    bracketOrdersEnabled: true,
    extendedHours: false,
} as unknown as BrokerCapabilities

function ticketWith(
    can: () => Promise<BrokerCapabilities> = async () => CAN,
    account = ACCOUNT,
) {
    const order = vi.fn()
    const book = {
        account,
        positions: new Map(),
        balance: { now: { buyingPower: 500 } },
    }
    const ticket = new Ticket({
        book: book as unknown as AccountBook,
        trader: { order } as unknown as Trader,
        capabilities: { of: can } as unknown as Capabilities,
        priceOf: () => 100,
        pointValueOf: () => 1,
    })

    return { ticket, order, book }
}

test('gives the review what is typed, and forgets its prices once it is sent', async () => {
    const { ticket, order } = ticketWith()
    await ticket.trade(AAPL)
    ticket.set({ type: 'limit', limit: '99', loss: '97', risk: '20' })
    ticket.review()

    const [body, { worth, onSent }] = order.mock.calls[0] ?? []
    expect(body).toMatchObject({
        orderType: 'limit',
        limitPrice: '99',
        quantity: '10',
        stopLoss: { stopPrice: '97' },
    })
    expect(worth(97)).toBe(-20)
    onSent()
    expect(ticket.fields).toMatchObject({ limit: '', loss: '', risk: '20' })
})

test('takes the size that was typed last', async () => {
    const { ticket } = ticketWith()
    await ticket.trade(AAPL)
    ticket.set({ loss: '98', risk: '100' })
    expect(ticket.summary.quantity).toBe('50')
    // Without the risk the size stays.
    ticket.set({ risk: '' })
    expect(ticket.fields.quantity).toBe('50')

    ticket.set({ risk: '10' })
    ticket.set({ quantity: '7' })
    expect(ticket.fields).toMatchObject({ quantity: '7', risk: '' })
})

test('does not size an option by the risk of the stock before', async () => {
    const { ticket } = ticketWith()
    await ticket.trade(AAPL)
    ticket.set({ risk: '100' })
    await ticket.trade({
        symbol: 'AAPL 270115C100',
        assetClass: 'option',
        about: '',
    })
    ticket.fields = { ...ticket.fields, quantity: '2' }

    expect(ticket.canRisk).toBe(false)
    expect(ticket.summary).toMatchObject({ quantity: '2', sizeProblem: null })
})

test('says in English what is wrong', async () => {
    const { ticket } = ticketWith()
    await ticket.trade(AAPL)
    ticket.set({ quantity: '10', profit: '95', loss: '105' })
    expect(warningText(ticket)).toBe(
        'The take profit has to be above the price of the order. The stop loss has to be below the price of the order. This needs about 1,000.00, more than your buying power of 500.00.',
    )
    ticket.set({ profit: '106', loss: '98' })
    expect(sumsOf(ticket)).toEqual([
        ['Estimated value', '1,000.00'],
        ['Buying power', '500.00'],
        ['Reward to risk', '3 to 1'],
    ])
    ticket.set({ risk: '1', loss: '97' })
    expect(sizeText(ticket)).toMatch(/would lose about 3\.00/)
})

test('an answer for another symbol comes too late', async () => {
    let answer = (_: BrokerCapabilities) => {}
    const { ticket } = ticketWith(
        vi
            .fn()
            .mockReturnValueOnce(
                new Promise(resolve => {
                    answer = resolve
                }),
            )
            .mockResolvedValueOnce({ ...CAN, supportedOrderTypes: [] }),
    )
    const first = ticket.trade(AAPL)
    await ticket.trade({ ...AAPL, symbol: 'MSFT' })
    answer(CAN)
    await first

    expect(ticket.why).toBe('untraded')
    expect(whyText(ticket, ACCOUNT)).toBe(
        'Broker does not trade MSFT through TradersPost.',
    )
})

test('sends nothing while nothing can be ordered', async () => {
    const { ticket, order } = ticketWith(undefined, {
        ...ACCOUNT,
        mode: 'live',
        canTrade: false,
    })
    await ticket.trade(AAPL)
    ticket.review()

    expect(whyText(ticket, { broker: 'Broker', mode: 'live' })).toMatch(
        /real money/,
    )
    expect(order).not.toHaveBeenCalled()
})
