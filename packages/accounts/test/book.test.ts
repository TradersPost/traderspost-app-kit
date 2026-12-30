// @vitest-environment jsdom
import type { TradersPostClient } from '@traderspost/sdk'
import { beforeEach, expect, test, vi } from 'vitest'
import { AccountBook } from '../src/book.ts'
import type { LiveStream } from '../src/live.ts'
import { profitAt } from '../src/profit.ts'
import { priceIn } from '../src/quotes.ts'
import { ACCOUNT, LONG, orderWith } from './orders.ts'

const stream = {
    trading: new Set(),
    quotes: () => () => {},
} as unknown as LiveStream

let book: AccountBook

beforeEach(() => {
    book = new AccountBook({} as TradersPostClient, stream)
    book.account = ACCOUNT
})

test('a profit goes by the side, the size and the worth of a point', () => {
    const future = { ...LONG, quantity: '2', pointValue: '50' }

    expect(profitAt(LONG, 103)).toBe(30)
    expect(profitAt(future, 103)).toBe(300)
    expect(profitAt({ ...future, side: 'short' }, 103)).toBe(-300)
})

test('a profit that cannot be worked out is what the broker said', () => {
    const unknown = { ...LONG, pointValue: null, unrealizedPl: '12.5' }
    book.priced('AAPL', 103)

    expect(book.profitOf(unknown)).toBe(12.5)
    expect(book.profitOf(LONG)).toBe(30)
})

test('knows which orders get out of a position', () => {
    const stop = orderWith({ id: 's', side: 'sell', stopPrice: '95' })
    const more = orderWith({ id: 'm', limitPrice: '95' })
    const turn = orderWith({ id: 't', side: 'sell', quantity: '20' })
    book.positions.set('us_equity AAPL', LONG)
    book.keepOrders([stop, more, turn])

    expect(book.exitedBy(stop)?.quantity).toBe('10')
    expect(book.exitedBy(more)).toBeNull()
    // More than is held turns the position around.
    expect(book.exitedBy(turn)).toBeNull()
})

test('an exit of an entry that waits is not one of the position', () => {
    const entry = orderWith({ id: 'entry', limitPrice: '90' })
    const exit = orderWith({
        id: 'exit',
        side: 'sell',
        status: 'held',
        stopPrice: '85',
        parentOrderId: 'entry',
    })
    book.positions.set('us_equity AAPL', LONG)
    book.keepOrders([entry, exit])

    expect(book.exitsOf(LONG)).toEqual([])
})

test('an answer to a change does not undo what the stream told since', () => {
    const before = orderWith({ limitPrice: '90' })
    const told = orderWith({ limitPrice: '92', filledQuantity: '5' })
    book.keepOrders([before])
    book.keepOrders([told])
    book.modified(before, {
        previousOrderId: 'order',
        orderId: 'order',
        order: orderWith({ limitPrice: '92' }),
    } as Parameters<AccountBook['modified']>[1])

    expect(book.orders.get('order')).toBe(told)
})

test('the exits of an entry that never filled are gone with it', () => {
    const entry = orderWith({ id: 'entry', limitPrice: '90' })
    const exit = orderWith({
        id: 'exit',
        status: 'held',
        stopPrice: '85',
        parentOrderId: 'entry',
    })
    book.keepOrders([entry, exit])
    book.keepOrders([{ ...entry, status: 'replaced', replacedBy: 'next' }])
    expect(book.orders.has('exit')).toBe(true)
    book.keepOrders([{ ...entry, status: 'canceled', filledQuantity: '1' }])
    expect(book.orders.has('exit')).toBe(true)

    book.keepOrders([{ ...entry, status: 'canceled' }])
    expect(book.orders.has('exit')).toBe(false)
})

test('reads again when an exit outlives its position, and only then', () => {
    vi.useFakeTimers()
    const load = vi.spyOn(book, 'load').mockResolvedValue()
    const exit = orderWith({
        id: 'exit',
        status: 'held',
        side: 'sell',
        parentOrderId: 'entry',
    })
    const close = () => {
        book.positions.set('us_equity AAPL', LONG)
        book.keepPositions([])
        vi.advanceTimersByTime(5_000)
    }
    close()
    book.keepOrders([{ ...exit, parentOrderId: null }])
    close()
    expect(load).not.toHaveBeenCalled()

    book.keepOrders([exit])
    close()
    expect(load).toHaveBeenCalledOnce()
    vi.useRealTimers()
})

test('an exit that is changed still belongs to its entry', () => {
    const before = orderWith({
        id: 'exit',
        stopPrice: '85',
        parentOrderId: 'entry',
        orderClass: 'bracket',
    })
    book.keepOrders([before])
    book.modified(before, {
        previousOrderId: 'exit',
        orderId: 'next',
        order: orderWith({ id: 'next', stopPrice: '86' }),
    } as Parameters<AccountBook['modified']>[1])

    expect(book.orders.has('exit')).toBe(false)
    expect(book.orders.get('next')).toMatchObject({
        stopPrice: '86',
        parentOrderId: 'entry',
        orderClass: 'bracket',
    })
})

test('a position is worth its last trade, wherever the bid and ask went', () => {
    const quote = { last: '100', bid: '102', ask: '103', mark: '102.5' }

    expect(priceIn(quote)).toBe(100)
})

test('without a trade a position keeps what its broker said it is worth', () => {
    const quote = { last: null, bid: '102', ask: '103', mark: '102.5' }
    const held = { ...LONG, currentPrice: '101', unrealizedPl: '10' }

    expect(priceIn(quote)).toBeNull()
    expect(book.priceOf(held)).toBe(101)
    expect(book.profitOf(held)).toBe(10)
})

test('a book without a chart follows the account alone', async () => {
    const list = async () => ({ data: [] })
    const client = {
        orders: { list },
        positions: { list },
    } as unknown as TradersPostClient
    const portfolio = new AccountBook(client, stream)
    portfolio.balance.load = async () => {}
    portfolio.follow(ACCOUNT)
    await expect.poll(() => portfolio.read).toBe('ready')

    expect(portfolio.ticker).toBeNull()
})
