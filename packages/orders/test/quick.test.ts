import type { AccountBook } from '@traderspost/accounts'
import {
    type Capabilities,
    type HeldPosition,
    type Instrument,
    isWorking,
    type Link,
    RejectedError,
    Store,
} from '@traderspost/accounts'
import { ApiError, type Order, type TradersPostClient } from '@traderspost/sdk'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ACCOUNT, LONG, orderWith } from '../../accounts/test/orders.ts'
import { type QuickEnd, QuickTrader } from '../src/quick.ts'
import { exitsAt } from '../src/rules.ts'
import { notQuickText, quickText } from '../src/text.ts'

const AAPL: Instrument = { symbol: 'AAPL', assetClass: 'us_equity', about: '' }
const KEY = 'us_equity AAPL'
const STOP = orderWith({ id: 'stop', side: 'sell', type: 'stop' })

/** A book that a test changes as the stream would. */
class Book extends Store {
    account = ACCOUNT
    ticker: Instrument | null = AAPL
    link: Link | 'unsupported' = 'live'
    read: AccountBook['read'] = 'ready'
    orders = new Map<string, Order>()
    positions = new Map<string, HeldPosition>()
    load = vi.fn(async () => {})
    sent(order: Order) {
        this.keep(order)
    }
    exitsOf({ side }: HeldPosition) {
        return [...this.orders.values()].filter(
            order =>
                isWorking(order) &&
                order.side === (side === 'long' ? 'sell' : 'buy'),
        )
    }
    keep(order: Order) {
        this.orders.set(order.id ?? '', order)
        this.changed()
    }
    hold(held: number, key = KEY) {
        if (held === 0) {
            this.positions.delete(key)
        } else {
            this.positions.set(key, {
                ...LONG,
                side: held < 0 ? 'short' : 'long',
                quantity: String(Math.abs(held)),
            })
        }
        this.changed()
    }
}

let book: Book
let quick: QuickTrader
const create = vi.fn()
const close = vi.fn()
const cancelAll = vi.fn()
const onEnd = vi.fn<(end: QuickEnd) => void>()
const known = vi.fn()

const market = (parts: Partial<Order> = {}) =>
    orderWith({ id: 'sent', type: 'market', quantity: '2', ...parts })
const filled = (parts: Partial<Order> = {}) =>
    market({
        status: 'filled',
        filledQuantity: parts.quantity ?? '2',
        averageFillPrice: '101.5',
        ...parts,
    })
const wait = (ms = 0) => vi.advanceTimersByTimeAsync(ms)
const end = () => onEnd.mock.lastCall?.[0]

beforeEach(() => {
    vi.useFakeTimers()
    vi.resetAllMocks()
    known.mockReturnValue({
        supportedOrderTypes: ['market', 'limit'],
        supportedShortOrderTypes: ['market', 'limit'],
        nettingAssetClasses: ['us_equity'],
    })
    create.mockImplementation(async () => ({ order: market(), warnings: [] }))
    close.mockImplementation(async () => {
        setTimeout(() => {
            book.keep(filled({ id: 'closing', side: 'sell' }))
            book.hold(0)
        }, 50)

        return { order: market({ id: 'closing', side: 'sell' }) }
    })
    cancelAll.mockImplementation(async () => {
        for (const order of [...book.orders.values()].filter(isWorking)) {
            book.keep({ ...order, status: 'canceled' })
        }

        return {
            failed: [],
            unknownOrderIds: [],
            notAttemptedOrderIds: [],
            stopped: false,
        }
    })
    book = new Book()
    quick = new QuickTrader({
        client: {
            orders: { create, cancelAll },
            positions: { close },
        } as unknown as TradersPostClient,
        book: book as unknown as AccountBook,
        capabilities: { known } as unknown as Capabilities,
        onEnd,
    })
})
afterEach(() => vi.useRealTimers())

test('sends nothing before it is turned on', async () => {
    book.hold(2)
    quick.enter('buy', '1')
    quick.reverse()
    await quick.flatten()

    expect(quick.whyNot('buy', '1')).toBe('off')
    expect(create).not.toHaveBeenCalled()
    expect(close).not.toHaveBeenCalled()
})

test('sends one order for a tap, and waits until the position shows it', async () => {
    quick.arm(AAPL, 5)
    quick.enter('buy', '2')
    quick.enter('buy', '2')
    await wait()
    expect(create).toHaveBeenCalledExactlyOnceWith({
        id: 'one',
        body: {
            symbol: 'AAPL',
            assetClass: 'us_equity',
            side: 'buy',
            orderType: 'market',
            quantity: '2',
        },
    })
    expect(quick.now).toEqual({ action: 'buy', step: 'filling' })

    book.keep(filled())
    await wait()
    expect(quick.whyNot('buy', '1')).toBe('busy')
    book.hold(2)
    await wait()

    expect(quick.whyNot('buy', '1')).toBeNull()
    expect(end()).toMatchObject({ action: 'buy', result: 'done' })
    expect(quickText(end() as QuickEnd)).toBe('Bought 2 AAPL at 101.50.')
})

test('does not read again when the broker kept a fee in coins', async () => {
    const coin: Instrument = {
        symbol: 'BTC-USD',
        assetClass: 'crypto',
        about: '',
    }
    book.ticker = coin
    quick.arm(coin, 1)
    quick.enter('buy', '0.001')
    await wait()
    book.keep(filled({ quantity: '0.001' }))
    await wait()
    expect(quick.now).not.toBeNull()
    book.hold(0.0009982, 'crypto BTC-USD')
    await wait()

    expect(end()).toMatchObject({ action: 'buy', result: 'done' })
    await wait(10_000)
    expect(book.load).not.toHaveBeenCalled()
})

test('never leads to more than the person allowed', () => {
    quick.arm(AAPL, 3)
    expect(quick.whyNot('buy', '3')).toBeNull()
    expect(quick.whyNot('buy', '4')).toBe('max')
    expect(quick.whyNot('buy', '')).toBe('quantity')

    book.hold(2)
    expect(quick.whyNot('buy', '2')).toBe('max')
    expect(quick.whyNot('sell', '5')).toBeNull()
    expect(quick.whyNot('sell', '6')).toBe('max')

    // Only out of a position that is larger already.
    book.hold(-10)
    expect(quick.whyNot('buy', '4')).toBeNull()
    expect(quick.whyNot('sell', '1')).toBe('max')
    expect(quick.whyNot('reverse')).toBe('max')
})

test('leaves no exit behind that could open a new position', () => {
    book.hold(3)
    const exit = { side: 'sell', quantity: '1' } as const
    book.keep(orderWith({ ...exit, id: 'a', type: 'stop', stopPrice: '90' }))
    book.keep(orderWith({ ...exit, id: 'b', type: 'limit' }))
    quick.arm(AAPL, 5)
    expect(quick.whyNot('sell', '2')).toBeNull()
    expect(quick.whyNot('sell', '3')).toBe('exits')
    expect(quick.whyNot('sell', '4')).toBe('exits')
    expect(quick.whyNot('buy', '1')).toBeNull()

    book.keep(orderWith({ ...exit, id: 'c', type: 'stop', stopPrice: '90' }))
    expect(quick.whyNot('sell', '2')).toBe('exits')
    expect(quick.whyNot('reverse')).toBeNull()
})

test('a locked account can still get out', () => {
    quick.arm(AAPL, 5)
    book.hold(3)
    book.account.isLocked = true
    try {
        expect(quick.whyNot('buy', '1')).toBe('locked')
        expect(quick.whyNot('reverse')).toBe('locked')
        expect(quick.whyNot('sell', '1')).toBeNull()
        expect(quick.whyNot('flatten')).toBeNull()
    } finally {
        book.account.isLocked = false
    }
})

test('is turned off with the account or the symbol', () => {
    quick.arm(AAPL, 5)
    book.ticker = { ...AAPL, symbol: 'MSFT' }
    book.changed()
    expect(quick.armed).toBeNull()

    book.ticker = AAPL
    quick.arm(AAPL, 5)
    book.account = { ...ACCOUNT, id: 'two' }
    book.changed()
    expect(quick.armed).toBeNull()
})

test('says why it cannot be turned on', () => {
    book.link = 'unsupported'
    expect(quick.whyNotFor(AAPL)).toBe('untold')
    expect(() => quick.arm(AAPL, 5)).toThrow()
    book.link = 'live'
    known.mockReturnValue({ supportedOrderTypes: ['limit'] })
    expect(quick.whyNotFor(AAPL)).toBe('untraded')
    known.mockReturnValue(null)
    expect(quick.whyNotFor(AAPL)).toBe('loading')
    expect(quick.whyNotFor({ ...AAPL, assetClass: 'index' })).toBe('index')
    expect(notQuickText('untold', ACCOUNT, 'AAPL')).toContain('Broker')
})

test('an order without an answer is not sent again, and stops new ones', async () => {
    create.mockRejectedValue(new Error('gone'))
    quick.arm(AAPL, 5)
    quick.enter('buy', '2')
    await wait()

    expect(end()?.result).toBe('unclear')
    expect(book.load).toHaveBeenCalled()
    expect(quick.whyNot('buy', '1')).toBe('unclear')
    expect(quick.whyNot('flatten')).toBeNull()

    // Not known here, and the broker may hold it all the same.
    quick.flatten()
    await wait(100)
    expect(cancelAll).toHaveBeenCalledOnce()
    expect(close).toHaveBeenCalledOnce()

    await wait(10_000)
    quick.arm(AAPL, 5)
    expect(quick.whyNot('buy', '1')).toBeNull()
    expect(create).toHaveBeenCalledOnce()
})

test('a refused order leaves it on', async () => {
    create.mockResolvedValue({
        order: market({ status: 'rejected', rejectReason: 'Too large.' }),
    })
    quick.arm(AAPL, 5)
    quick.enter('sell', '2')
    await wait()

    expect(quickText(end() as QuickEnd)).toBe('Could not sell: Too large.')
    expect(quick.whyNot('sell', '1')).toBeNull()
})

test('reads once what the stream did not tell', async () => {
    quick.arm(AAPL, 5)
    quick.enter('buy', '2')
    await wait(4_000)
    expect(book.load).not.toHaveBeenCalled()
    await wait(60_000)
    expect(book.load).toHaveBeenCalledOnce()
    expect(quick.whyNot('buy', '1')).toBe('busy')
})

test('reverses with one order for twice the size, after the exits are canceled', async () => {
    book.hold(2)
    book.keep(STOP)
    quick.arm(AAPL, 5)
    quick.reverse()
    await wait()

    expect(cancelAll).toHaveBeenCalledWith(
        { id: 'one', symbols: 'AAPL', assetClasses: 'us_equity' },
        expect.anything(),
    )
    expect(create.mock.lastCall?.[0].body).toMatchObject({
        side: 'sell',
        quantity: '4',
    })
    book.keep(filled({ side: 'sell', quantity: '4' }))
    book.hold(-2)
    await wait()
    expect(end()).toMatchObject({ result: 'done', hasCanceled: true })
})

test('does not reverse a position that its stop loss closed meanwhile', async () => {
    book.hold(2)
    book.keep(STOP)
    cancelAll.mockImplementation(async () => {
        book.keep({ ...STOP, status: 'filled' })
        book.hold(0)

        return {
            failed: [],
            unknownOrderIds: [],
            notAttemptedOrderIds: [],
            stopped: false,
        }
    })
    quick.arm(AAPL, 5)
    quick.reverse()
    await wait()

    expect(create).not.toHaveBeenCalled()
    expect(end()?.result).toBe('refused')
})

describe('where one order does not go through flat', () => {
    beforeEach(() => {
        known.mockReturnValue({
            supportedOrderTypes: ['market'],
            supportedShortOrderTypes: ['market'],
            nettingAssetClasses: [],
        })
        book.hold(2)
        book.keep(STOP)
        quick.arm(AAPL, 5)
    })

    test('reverses with two orders, the second after the position is closed', async () => {
        quick.reverse()
        await wait()
        expect(cancelAll).toHaveBeenCalledBefore(close)
        expect(close).toHaveBeenCalledOnce()
        expect(create).not.toHaveBeenCalled()
        expect(quick.whyNot('buy', '1')).toBe('busy')

        await wait(100)
        expect(create).toHaveBeenCalledOnce()
        expect(create.mock.lastCall?.[0].body).toMatchObject({
            side: 'sell',
            quantity: '2',
        })
        book.keep(filled({ side: 'sell' }))
        book.hold(-2)
        await wait()
        expect(end()).toMatchObject({
            action: 'reverse',
            result: 'done',
            isClosed: true,
        })
        expect(onEnd).toHaveBeenCalledOnce()
    })

    test('says that it is closed when the second order is refused', async () => {
        create.mockRejectedValue(new RejectedError('Nothing to borrow.'))
        quick.reverse()
        await wait(100)

        expect(end()?.result).toBe('refused')
        expect(quickText(end() as QuickEnd)).toMatch(
            /^Your position in AAPL is closed, but not reversed: Nothing to borrow\./,
        )
        expect(quick.whyNot('buy', '1')).toBeNull()
    })

    test('says that it is closed when the second order gets no answer', async () => {
        create.mockRejectedValue(new Error('gone'))
        quick.reverse()
        await wait(100)

        expect(create).toHaveBeenCalledOnce()
        expect(end()).toMatchObject({ result: 'unclear', isClosed: true })
        expect(quickText(end() as QuickEnd)).toContain('was closed, and no')
        expect(quick.whyNot('buy', '1')).toBe('unclear')
    })

    test('opens nothing when the position does not close in time, nor when it closes later', async () => {
        close.mockResolvedValue({
            order: market({ id: 'closing', side: 'sell' }),
        })
        quick.reverse()
        await wait(5_100)
        expect(book.load).toHaveBeenCalledOnce()
        expect(end()).toMatchObject({ result: 'open', isClosed: false })
        expect(quickText(end() as QuickEnd)).toContain('Nothing was opened')

        book.keep(filled({ id: 'closing', side: 'sell' }))
        book.hold(0)
        await wait(60_000)
        expect(create).not.toHaveBeenCalled()
    })

    test('opens nothing when the order to close is refused', async () => {
        close.mockResolvedValue({
            order: market({
                id: 'closing',
                status: 'rejected',
                rejectReason: 'Halted.',
            }),
        })
        quick.reverse()
        await wait(100)

        expect(create).not.toHaveBeenCalled()
        expect(end()).toMatchObject({ result: 'refused', isClosed: false })
        expect(quickText(end() as QuickEnd)).toContain('Halted.')
    })

    test('opens nothing when no answer comes to the order to close', async () => {
        close.mockRejectedValue(new Error('gone'))
        quick.reverse()
        await wait(100)

        expect(create).not.toHaveBeenCalled()
        expect(end()).toMatchObject({ result: 'unclear', isClosed: false })
    })

    test('opens nothing when it is flattened meanwhile', async () => {
        quick.reverse()
        await wait()
        quick.flatten()
        await wait(3_000)

        expect(create).not.toHaveBeenCalled()
        expect(end()).toMatchObject({ action: 'flatten', result: 'done' })
        expect(book.positions.size).toBe(0)
    })

    test('opens nothing when another account is chosen meanwhile', async () => {
        quick.reverse()
        await wait()
        book.account = { ...ACCOUNT, id: 'two' }
        book.hold(0)
        await wait(100)

        expect(create).not.toHaveBeenCalled()
        expect(end()).toMatchObject({ result: 'refused', isClosed: false })
    })

    test('turns around only a short position where nothing is sold short', async () => {
        known.mockReturnValue({
            supportedOrderTypes: ['market'],
            supportedShortOrderTypes: [],
            nettingAssetClasses: [],
        })
        expect(quick.whyNot('reverse')).toBe('no-short')
        expect(notQuickText('no-short', ACCOUNT, 'AAPL')).toContain('short')
        book.hold(-2)
        expect(quick.whyNot('reverse')).toBeNull()
    })
})

test('sells what is held where one order does not go through flat', async () => {
    known.mockReturnValue({
        supportedOrderTypes: ['market'],
        nettingAssetClasses: [],
    })
    book.hold(2)
    quick.arm(AAPL, 5)
    expect(quick.sizeOf('sell', '5')).toBe('2')
    expect(quick.sizeOf('sell', '1')).toBe('1')
    expect(quick.sizeOf('buy', '5')).toBe('5')
    quick.enter('sell', '5')
    await wait()

    expect(create.mock.lastCall?.[0].body.quantity).toBe('2')
})

test('a stop loss that went with its take profit is no order that could not be canceled', async () => {
    book.hold(2)
    book.keep(STOP)
    const failed = { orderId: 'stop', message: 'Not accepted.' }
    cancelAll.mockImplementation(async () => {
        setTimeout(() => book.keep({ ...STOP, status: 'canceled' }), 100)

        return {
            failed: [failed],
            unknownOrderIds: [],
            notAttemptedOrderIds: [],
            stopped: false,
        }
    })
    quick.arm(AAPL, 5)
    quick.reverse()
    await wait(200)
    expect(create).toHaveBeenCalledOnce()
})

test('an empty book after a read that failed is not a closed position', async () => {
    known.mockReturnValue({
        supportedOrderTypes: ['market'],
        supportedShortOrderTypes: ['market'],
        nettingAssetClasses: [],
    })
    close.mockResolvedValue({ order: market({ id: 'closing', side: 'sell' }) })
    book.load.mockImplementation(async () => {
        book.read = 'failed'
        book.hold(0)
    })
    book.hold(2)
    quick.arm(AAPL, 5)
    quick.reverse()
    await wait(10_000)
    expect(create).not.toHaveBeenCalled()
    expect(end()?.result).toBe('open')

    expect(quick.whyNot('buy', '1')).toBe('reading')
    expect(quick.whyNot('flatten')).toBeNull()
    quick.flatten()
    await wait(20_000)
    expect(end()?.result).toBe('open')
})

test('does not reverse while an order could not be canceled', async () => {
    book.hold(2)
    book.keep(STOP)
    cancelAll.mockResolvedValue({
        failed: [{ orderId: 'stop', message: 'Not accepted.' }],
        unknownOrderIds: [],
        notAttemptedOrderIds: [],
        stopped: false,
    })
    quick.arm(AAPL, 5)
    quick.reverse()
    await wait(2_100)

    expect(create).not.toHaveBeenCalled()
    expect(quickText(end() as QuickEnd)).toContain('Not accepted.')
})

test('gets out: the orders are canceled before the position is closed', async () => {
    book.hold(2)
    book.keep(STOP)
    quick.arm(AAPL, 5)
    quick.flatten()
    quick.flatten()
    await wait(100)

    expect(cancelAll).toHaveBeenCalledBefore(close)
    expect(close).toHaveBeenCalledExactlyOnceWith({
        id: 'one',
        symbol: 'AAPL',
        assetClass: 'us_equity',
    })
    expect(end()).toMatchObject({ action: 'flatten', result: 'done' })
    expect(quick.whyNot('flatten')).toBe('flat')
})

test('gets out although the orders could not be canceled, and says so', async () => {
    book.hold(2)
    book.keep(STOP)
    cancelAll.mockRejectedValue(new Error('gone'))
    quick.arm(AAPL, 5)
    quick.flatten()
    await wait(100)

    expect(close).toHaveBeenCalledOnce()
    expect(end()?.result).toBe('refused')
})

test('gets out of what was tapped right before', async () => {
    let answer = (_: unknown) => {}
    create.mockReturnValue(new Promise(resolve => (answer = resolve)))
    quick.arm(AAPL, 5)
    quick.enter('buy', '2')
    await wait()
    quick.flatten()
    await wait(300)
    expect(close).not.toHaveBeenCalled()

    answer({ order: filled(), warnings: [] })
    book.hold(2)
    await wait(100)
    expect(close).toHaveBeenCalledOnce()
    expect(end()).toMatchObject({ action: 'flatten', result: 'done' })
})

test('an entry that was not sent yet is not sent anymore', async () => {
    book.hold(2)
    quick.arm(AAPL, 5)
    quick.enter('buy', '2')
    quick.flatten()
    await wait(100)

    expect(create).not.toHaveBeenCalled()
    expect(close).toHaveBeenCalledOnce()
})

test('does not wait long for an order that is not answered', async () => {
    create.mockReturnValue(new Promise(() => {}))
    close.mockRejectedValue(
        Object.assign(Object.create(ApiError.prototype), {
            code: 'position_not_found',
        }),
    )
    quick.arm(AAPL, 5)
    quick.enter('buy', '2')
    await wait()
    quick.flatten()
    await wait(2_100)

    expect(close).toHaveBeenCalledOnce()
    expect(end()).toMatchObject({ action: 'flatten', result: 'done' })
    // It can still be filled.
    expect(quick.whyNot('buy', '1')).toBe('unclear')
})

test('gets out without a live connection', async () => {
    quick.arm(AAPL, 5)
    book.link = 'lost'
    book.changed()
    expect(quick.whyNot('buy', '1')).toBe('link')

    quick.flatten()
    await wait(100)
    expect(close).toHaveBeenCalledOnce()
})

test('says that the position is still open when it does not close', async () => {
    book.hold(2)
    close.mockResolvedValue({ order: market({ id: 'closing' }) })
    quick.arm(AAPL, 5)
    quick.flatten()
    await wait(6_000)

    expect(end()?.result).toBe('open')
    expect(quick.whyNot('flatten')).toBeNull()
})

test('the exits are so many steps from the price', () => {
    expect(exitsAt('buy', 21_034.25, 0.25, { profit: 8, loss: 4 })).toEqual({
        takeProfit: { limitPrice: '21036.25' },
        stopLoss: { stopPrice: '21033.25' },
    })
    expect(exitsAt('sell', 1.08513, 0.00001, { profit: 0, loss: 10 })).toEqual({
        stopLoss: { stopPrice: '1.08523' },
    })
    expect(exitsAt('buy', 100, 1, { profit: 0, loss: 0 })).toEqual({})
})
