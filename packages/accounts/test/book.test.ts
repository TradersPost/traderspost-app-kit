// @vitest-environment jsdom
import type { Quote, TradersPostClient } from '@traderspost/sdk'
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

/** A book whose broker answers when the test says so. */
function readBook(options?: { history?: boolean }) {
    const answers: Record<string, (value: unknown) => void> = {}
    const wait = (name: string) =>
        vi.fn(
            () =>
                new Promise(resolve => {
                    answers[name] = resolve
                }),
        )
    const balance = wait('balance')
    const positions = wait('positions')
    const orders = vi.fn(async (_: { status: string }) => ({ data: [] }))
    const read = new AccountBook(
        {
            orders: { list: orders },
            positions: { list: positions },
            connectionAccounts: { getBrokerAccount: balance },
        } as unknown as TradersPostClient,
        stream,
        stream,
        options,
    )
    read.follow(ACCOUNT)

    return { read, answers, balance, orders }
}
const WORTH = { equity: '1000', currency: 'USD', previousEquity: null }

test('reads the balance together with the positions, and waits for both', async () => {
    const { read, answers, balance } = readBook()
    expect(balance).toHaveBeenCalledOnce()
    answers.balance?.(WORTH)
    await new Promise(resolve => setTimeout(resolve))
    expect(read.balance.state).toBe('loading')
    answers.positions?.({ data: [{ ...LONG, currentPrice: '101' }] })
    await vi.waitFor(() => expect(read.balance.state).toBe('ready'))

    // The price the broker gave with the position can be late, and then its equity is not of that price.
    read.priced('AAPL', 103)
    expect(read.balance.now?.value).toBe(1000)
    read.priced('AAPL', 105)
    expect(read.balance.now?.value).toBe(1020)
})

test('a read in between does not take the last one after a trade away', async () => {
    vi.useFakeTimers()
    const { read, balance } = readBook()
    read.balance.loadSoon()
    await vi.advanceTimersByTimeAsync(1_000)
    read.load()
    expect(balance).toHaveBeenCalledTimes(2)

    await vi.advanceTimersByTimeAsync(20_000)
    expect(balance).toHaveBeenCalledTimes(3)
    vi.useRealTimers()
})

test('a read that is late does not bring back an order that is over', async () => {
    const { read, answers, orders } = readBook()
    const exit = orderWith({ id: 'exit', status: 'new' })
    orders.mockResolvedValue({ data: [exit] as never[] })
    read.keepOrders([{ ...exit, status: 'canceled' }])
    read.load()
    answers.balance?.(WORTH)
    answers.positions?.({ data: [] })
    await vi.waitFor(() => expect(read.read).toBe('ready'))
    await new Promise(resolve => setTimeout(resolve))

    expect(read.orders.get('exit')?.status).toBe('canceled')
})

test('says when a live price is delayed', () => {
    let quote = (_: Partial<Quote>) => {}
    const quoted = new AccountBook({} as TradersPostClient, stream, {
        quotes: (_account, _symbols, onQuote) => {
            quote = onQuote as typeof quote

            return () => {}
        },
    })
    quoted.account = ACCOUNT
    quoted.keepPositions([
        LONG as Parameters<AccountBook['keepPositions']>[0][0],
    ])
    quote({ symbol: 'AAPL', status: 'delayed', last: '101' })
    expect(quoted.arePricesDelayed).toBe(true)
    expect(quoted.priceOf(LONG)).toBe(101)

    quote({ symbol: 'AAPL', status: 'realtime', last: '101' })
    expect(quoted.arePricesDelayed).toBe(false)
})

test('reads no orders that are over for an app that does not show them', () => {
    const statusesOf = (options?: { history?: boolean }) =>
        readBook(options).orders.mock.calls.map(([{ status }]) => status)

    expect(statusesOf()).toEqual(['open', 'all'])
    expect(statusesOf({ history: false })).toEqual(['open'])
})

test('reads the balance twice after a trade, and once after another change', () => {
    vi.useFakeTimers()
    const load = vi.spyOn(book.balance, 'load').mockResolvedValue()
    book.balance.loadSoon(false)
    vi.advanceTimersByTime(20_000)
    expect(load).toHaveBeenCalledTimes(1)

    book.balance.loadSoon()
    vi.advanceTimersByTime(3_000)
    // A change after a trade does not take its second read away.
    book.balance.loadSoon(false)
    vi.advanceTimersByTime(20_000)
    expect(load).toHaveBeenCalledTimes(4)

    book.balance.loadSoon(false)
    vi.advanceTimersByTime(20_000)
    expect(load).toHaveBeenCalledTimes(5)
    vi.useRealTimers()
})

test('says when the plan allows no more live prices', () => {
    let refuse = () => {}
    const quoted = new AccountBook({} as TradersPostClient, stream, {
        quotes: (_account, _symbols, _onQuote, onRefused) => {
            refuse = onRefused ?? refuse

            return () => {}
        },
    })
    quoted.account = ACCOUNT
    quoted.keepPositions([
        LONG as Parameters<AccountBook['keepPositions']>[0][0],
    ])
    expect(quoted.arePricesRefused).toBe(false)
    refuse()

    expect(quoted.arePricesRefused).toBe(true)
})
