import { expect, test } from 'vitest'
import { linkedTo } from '../src/orders.ts'
import { expirationText, orderFacts, orderHistory } from '../src/text.ts'
import { orderWith } from './orders.ts'

test('says only what the order has', () => {
    const names = orderFacts(
        orderWith({ limitPrice: '99.5', fees: '1.2', feeCurrency: 'USD' }),
    ).map(({ name, value }) => `${name}: ${value}`)

    expect(names).toContain('Limit price: 99.50')
    expect(names).toContain('Fees: 1.20 USD')
    expect(names.join()).not.toMatch(/Stop price|Strike|Your ID/)
})

test('tells what happened from first to last', () => {
    const at = (hour: number) => new Date(Date.UTC(2027, 0, 4, hour))

    expect(
        orderHistory(
            orderWith({
                status: 'rejected',
                createdAt: at(15),
                submittedAt: at(16),
                failedAt: at(17),
            }),
        ).map(({ name }) => name),
    ).toEqual(['Created', 'Accepted', 'Rejected'])
})

test('finds the entry, the other exit, and the order it replaced', () => {
    const entry = orderWith({ id: 'entry' })
    const profit = orderWith({ id: 'profit', parentOrderId: 'entry' })
    const loss = orderWith({
        id: 'loss',
        parentOrderId: 'entry',
        replaces: 'old',
    })
    const old = orderWith({ id: 'old' })
    const all = [entry, profit, loss, old, orderWith({ id: 'other' })]
    const idsWith = (one: typeof entry) =>
        linkedTo(one, all).map(({ id }) => id)

    expect(idsWith(entry)).toEqual(['profit', 'loss'])
    expect(idsWith(loss)).toEqual(['entry', 'profit', 'old'])
})

test('an expiration has its year when the same day of this year is in the list too', () => {
    expect(expirationText('2027-01-15', 16)).not.toMatch(/2027/)
    expect(expirationText('2028-01-21', 387)).toMatch(/2028/)
})
