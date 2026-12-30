import type { AccountBook, Capabilities } from '@traderspost/accounts'
import type { BrokerCapabilities } from '@traderspost/sdk'
import { expect, test } from 'vitest'
import { ACCOUNT } from '../../accounts/test/orders.ts'
import { formOf, hasForm } from '../src/text.ts'
import { Ticket } from '../src/ticket.ts'
import type { Trader } from '../src/trader.ts'

const FULL = {
    supportedOrderTypes: ['market', 'stop_limit', 'trailing_stop'],
    timeInForces: ['day', 'gtc', 'gtd'],
    defaultTimeInForce: 'day',
    bracketOrdersEnabled: true,
    extendedHours: true,
} as unknown as BrokerCapabilities

async function open(can: Partial<BrokerCapabilities> = {}): Promise<Ticket> {
    const ticket = new Ticket({
        book: {
            account: ACCOUNT,
            positions: new Map(),
            balance: { now: null },
        } as unknown as AccountBook,
        trader: {} as Trader,
        capabilities: {
            of: async () => ({ ...FULL, ...can }),
        } as unknown as Capabilities,
        priceOf: () => 100,
        pointValueOf: () => 1,
    })
    await ticket.trade({ symbol: 'AAPL', assetClass: 'us_equity', about: '' })

    return ticket
}

const namesIn = (ticket: Ticket) =>
    formOf(ticket).map(({ fields }) => fields.map(({ name }) => name).join())

test('has only what the type of order needs', async () => {
    const ticket = await open()
    expect(namesIn(ticket)).toEqual([
        'side',
        'type',
        'quantity,risk',
        'profit,loss',
        'duration',
        'isExtended',
    ])
    ticket.set({ type: 'stop_limit' })
    expect(namesIn(ticket)).toContain('stop,limit')
    ticket.set({ type: 'trailing_stop' })
    expect(namesIn(ticket)).toContain('trail,distance')
})

test('has only what the broker takes', async () => {
    const ticket = await open({
        bracketOrdersEnabled: false,
        extendedHours: false,
    })

    expect(namesIn(ticket)).toEqual(['side', 'type', 'quantity', 'duration'])
    // A date would have to go with the last one, and is not asked for.
    expect(formOf(ticket).at(-1)?.fields).toMatchObject([
        {
            options: [
                ['day', 'Day'],
                ['gtc', 'Good till canceled'],
            ],
        },
    ])
    expect(hasForm(await open({ supportedOrderTypes: [] }))).toBe(false)
})

test('says what an exit comes to, and the quantity the risk allows', async () => {
    const ticket = await open()
    ticket.set({ risk: '20' })
    const row = (key: string) => formOf(ticket).find(one => one.key === key)
    expect(row('size')?.note).toMatch(/Set a stop loss price/)

    ticket.set({ loss: '98' })
    expect(row('size')).toMatchObject({
        fields: [{ value: '10' }, {}],
        note: '',
    })
    expect(row('exits')?.fields).toMatchObject([
        { worth: null },
        { worth: -20 },
    ])
})
