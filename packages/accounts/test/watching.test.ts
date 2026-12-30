// @vitest-environment jsdom
import type { Order, Quote, TradersPostClient } from '@traderspost/sdk'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Account } from '../src/accounts.ts'
import type { AccountBook } from '../src/book.ts'
import { FillWatch } from '../src/fills.ts'
import { PriceAlerts, type Reached } from '../src/price-alerts.ts'
import { fillSignal } from '../src/signal-text.ts'
import { Signals } from '../src/signals.ts'
import { Store } from '../src/store.ts'
import { Watchlist } from '../src/watchlist.ts'
import { ACCOUNT, orderWith } from './orders.ts'

const AAPL = {
    symbol: 'AAPL',
    assetClass: 'us_equity',
    about: 'Apple Inc.',
} as const
const MSFT = {
    symbol: 'MSFT',
    assetClass: 'us_equity',
    about: 'Microsoft',
} as const

const bars = vi.fn()
const client = {
    bars: { list: bars },
    marketData: { bars },
} as unknown as TradersPostClient
let asked: string[][]
let tell: (quote: Quote) => void
const quotes = {
    quotes: (
        _account: string | undefined,
        symbols: string[],
        onQuote: (quote: Quote) => void,
    ) => {
        asked.push(symbols)
        tell = onQuote

        return () => {}
    },
}
const priced = (symbol: string, last: string | null, status = 'live') =>
    tell({ symbol, last, status, quotedAt: new Date() } as unknown as Quote)

beforeEach(() => {
    localStorage.clear()
    asked = []
    vi.useFakeTimers({ now: new Date('2027-01-06T16:00:00Z') })
    bars.mockReset().mockRejectedValue(new Error('none'))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
})

test('a watchlist asks for all prices at once, and is there the next time', () => {
    const list = new Watchlist(client, quotes, { start: [AAPL] })
    list.follow(ACCOUNT)
    list.add(MSFT)
    list.add(MSFT)
    priced('MSFT', '400.5')

    expect(asked.at(-1)).toEqual(['AAPL', 'MSFT'])
    expect(list.priceOf(MSFT)).toBe(400.5)
    expect(list.priceOf(AAPL)).toBeNull()

    list.remove(AAPL)
    expect(new Watchlist(client, quotes, { start: [AAPL] }).symbols).toEqual([
        MSFT,
    ])
})

test('a change that is not known is not zero', async () => {
    const list = new Watchlist(client, quotes, { start: [AAPL] })
    list.follow(ACCOUNT)
    priced('AAPL', '100')
    expect(list.isLoading(AAPL)).toBe(true)
    await vi.advanceTimersByTimeAsync(0)

    expect(list.isLoading(AAPL)).toBe(false)
    expect(list.changeOf(AAPL)).toBeNull()
})

test('what is kept by something else does not break it', () => {
    localStorage.setItem('traderspost-watchlist', '[1, {"symbol": "X"}]')
    localStorage.setItem('traderspost-alerts', '{"no": "list"}')

    expect(new Watchlist(client, quotes).symbols).toEqual([])
    expect(new PriceAlerts(quotes, { onReached: () => {} }).all).toEqual([])
})

test('an alert tells once, when the price is reached or passed', () => {
    const onReached = vi.fn<(reached: Reached) => void>()
    const alerts = new PriceAlerts(quotes, { onReached })
    alerts.follow(ACCOUNT)
    alerts.add(AAPL, 105, 100)
    alerts.add(AAPL, 95, 100)
    priced('AAPL', '104.99')
    priced('AAPL', null)
    expect(onReached).not.toHaveBeenCalled()

    priced('AAPL', '106', 'delayed')
    priced('AAPL', '107')

    expect(onReached).toHaveBeenCalledOnce()
    expect(onReached.mock.calls[0]?.[0]).toMatchObject({
        alert: { price: 105, way: 'up' },
        price: 106,
        isDelayed: true,
    })
    expect(alerts.all).toMatchObject([{ price: 95, way: 'down' }])
})

test('an alert whose price was passed while the app was closed tells later', () => {
    new PriceAlerts(quotes, { onReached: () => {} }).add(AAPL, 105, 100)
    const onReached = vi.fn()
    new PriceAlerts(quotes, { onReached }).follow(ACCOUNT)
    priced('AAPL', '110')

    expect(onReached).toHaveBeenCalledOnce()
})

test('an alert also tells where the browser keeps nothing', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockReturnValue(null)
    const onReached = vi.fn()
    const alerts = new PriceAlerts(quotes, { onReached })
    alerts.follow(ACCOUNT)
    alerts.add(AAPL, 105, 100)
    priced('AAPL', '105')

    expect(onReached).toHaveBeenCalledOnce()
})

test('an alert at the price of the moment is none', () => {
    const alerts = new PriceAlerts(quotes, { onReached: () => {} })

    expect(alerts.add(AAPL, 100, 100)).toBeNull()
    expect(alerts.add(AAPL, Number.NaN, 100)).toBeNull()
})

/** A book with only what is looked at here. */
class Book extends Store {
    account: Account = ACCOUNT
    orders = new Map<string, Order>()

    keep(order: Order): void {
        this.orders.set(order.id ?? '', order)
        this.changed()
    }
}

test('tells of fills once, the parts together, and not of old ones', () => {
    const book = new Book()
    const onFill = vi.fn()
    new FillWatch(book as unknown as AccountBook, onFill)
    book.keep(
        orderWith({
            id: 'old',
            status: 'filled',
            filledQuantity: '10',
            filledAt: new Date('2027-01-05T15:00:00Z'),
        }),
    )
    book.keep(orderWith({ id: 'open' }))
    book.keep(orderWith({ id: 'open', filledQuantity: '4' }))
    book.keep(orderWith({ id: 'open', filledQuantity: '10' }))
    vi.advanceTimersByTime(1000)
    book.changed()
    vi.advanceTimersByTime(1000)

    expect(onFill).toHaveBeenCalledOnce()
    expect(onFill.mock.calls[0]?.[1]).toBe(10)
})

test('tells of an order that is new and filled already, and not after another account was chosen', () => {
    const book = new Book()
    const onFill = vi.fn()
    new FillWatch(book as unknown as AccountBook, onFill)
    const filled = orderWith({
        id: 'market',
        status: 'filled',
        filledQuantity: '10',
        filledAt: new Date('2027-01-06T16:00:01Z'),
    })
    book.keep(filled)
    vi.advanceTimersByTime(1000)
    expect(onFill).toHaveBeenCalledOnce()

    vi.setSystemTime('2027-01-06T17:00:00Z')
    book.account = { ...ACCOUNT, key: 'other' }
    book.orders = new Map([['market', filled]])
    book.changed()
    vi.advanceTimersByTime(1000)
    expect(onFill).toHaveBeenCalledOnce()
})

test('says what filled, and how much of a part', () => {
    const order = orderWith({
        status: 'partially_filled',
        filledQuantity: '4',
        averageFillPrice: '345.6',
    })

    expect(fillSignal(order, 4, ACCOUNT)).toMatchObject({
        kind: 'fill',
        title: 'Bought 4 AAPL at 345.60',
        text: expect.stringMatching(/^4 .*10 filled so far\. Paper$/),
    })
})

test('a fill goes away by itself, and an alert stays', () => {
    const signals = new Signals()
    signals.tell({ kind: 'alert', title: 'AAPL rose', text: '' })
    signals.tell({ kind: 'fill', title: 'Bought', text: '' })
    expect(signals.all.map(({ title }) => title)).toEqual([
        'Bought',
        'AAPL rose',
    ])
    vi.advanceTimersByTime(60_000)
    expect(signals.all.map(({ title }) => title)).toEqual(['AAPL rose'])

    signals.setSound(false)
    expect(new Signals().hasSound).toBe(false)
})
