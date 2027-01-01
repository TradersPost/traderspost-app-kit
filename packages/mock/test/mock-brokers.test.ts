// How orders go at a broker that is not as quick and as kind as the mock is by itself.
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
    type Change,
    MockBroker,
    type Rules,
    type Start,
} from '../src/broker.ts'
import { OANDA } from '../src/brokers.ts'
import { setMarket } from '../src/market.ts'

let told: string[]

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-15T16:00Z') })
    setMarket({})
    told = []
})
afterEach(() => {
    vi.useRealTimers()
    setMarket({})
})

const note = (change: Change) => {
    if (change.type === 'order') {
        told.push(change.event)
    }
}
const brokerWith = (rules: Rules, start: Start = {}) =>
    new MockBroker(note, start, { rules })
const order = {
    symbol: 'AAPL',
    side: 'buy',
    order_type: 'market',
    quantity: '9',
}

test('an order fills in parts, and each says how much it was', () => {
    const broker = brokerWith({ fills: 'parts' })
    const { id } = broker.send(order)
    expect(broker.order(id ?? '')?.status).toBe('partially_filled')
    broker.tick()
    broker.tick()

    expect(broker.order(id ?? '')?.status).toBe('filled')
    expect(broker.position('AAPL')?.quantity).toBe('9')
    expect(told).toEqual([
        'created',
        'partially_filled',
        'partially_filled',
        'filled',
    ])
})

test('an order waits until the market opens, and one for the day ends with it', () => {
    vi.setSystemTime(Date.parse('2026-12-15T22:30Z'))
    setMarket({ hours: 'real' })
    const broker = brokerWith({})
    const { id } = broker.send({ ...order, time_in_force: 'gtc' })
    expect(broker.order(id ?? '')?.status).toBe('accepted')
    vi.setSystemTime(Date.parse('2026-12-16T15:00Z'))
    broker.tick()
    expect(broker.order(id ?? '')?.status).toBe('filled')

    const low = broker.send({
        ...order,
        order_type: 'limit',
        limit_price: '100',
        time_in_force: 'day',
    })
    vi.setSystemTime(Date.parse('2026-12-17T15:00Z'))
    broker.tick()
    expect(broker.order(low.id ?? '')?.status).toBe('expired')
})

test('a cash account buys what it can pay, and sells what it holds', () => {
    const broker = brokerWith({}, { type: 'cash', cash: 1_000 })

    expect(() => broker.send(order)).toThrow(/it costs/)
    expect(() => broker.send({ ...order, side: 'sell' })).toThrow()
    expect(broker.orders()).toEqual([])
})

test('a changed order is a new one at a broker that replaces it', () => {
    const broker = new MockBroker(note, {}, { info: OANDA })
    const old = broker.send({
        symbol: 'EUR/USD',
        side: 'buy',
        order_type: 'limit',
        limit_price: '0.9',
        quantity: '1000',
    })
    const changed = broker.modify(old, { limit_price: '0.95' })

    expect(changed.id).not.toBe(old.id)
    expect(broker.order(old.id ?? '')?.status).toBe('replaced')
    expect(told).toContain('replaced')
})
