import type { Quote, TradersPostClient } from '@traderspost/sdk'
import { expect, test, vi } from 'vitest'
import type { Account } from '../src/accounts.ts'
import type { LiveStream } from '../src/live.ts'
import { Portfolio } from '../src/portfolio.ts'
import { SharedQuotes } from '../src/quotes.ts'
import { ACCOUNT, LONG, orderWith } from './orders.ts'

interface Told {
    equity?: string
    previousEquity?: string | null
    currency?: string
    positions?: unknown[]
    fails?: boolean
}

const accountOf = (id: string, parts: Partial<Account> = {}): Account => ({
    ...ACCOUNT,
    id,
    key: id,
    label: id,
    ...parts,
})

/** A portfolio of accounts of which the broker says this. */
async function open(
    told: Record<string, Told>,
    accounts = Object.keys(told).map(id => accountOf(id)),
) {
    const quotes = vi.fn(
        (
            _account: string | undefined,
            _symbols: string[],
            _onQuote: (quote: Quote) => void,
        ) => vi.fn(),
    )
    const stream = {
        trading: new Set(),
        quotesOf: () => undefined,
        quotes,
    } as unknown as LiveStream
    const client = {
        positions: {
            list: async ({ id }: { id: string }) => {
                if (told[id]?.fails) {
                    throw new Error('The broker is away.')
                }

                return { data: told[id]?.positions ?? [] }
            },
        },
        orders: { list: async () => ({ data: [] }) },
        connectionAccounts: {
            getBrokerAccount: async ({ id }: { id: string }) => ({
                equity: '1000',
                previousEquity: '1000',
                currency: 'USD',
                unrealizedPl: null,
                cash: null,
                buyingPower: null,
                ...told[id],
            }),
        },
    } as unknown as TradersPostClient
    const portfolio = new Portfolio(client, stream, accounts)
    await vi.waitFor(() =>
        expect(
            portfolio.books.map(({ balance }) => balance.state),
        ).not.toContain('loading'),
    )

    return { portfolio, quotes }
}

test('adds up what the accounts are worth, and says whose part is missing', async () => {
    const { portfolio } = await open({
        one: { equity: '1100' },
        two: { equity: '3000', previousEquity: null },
        away: { fails: true },
        euro: { currency: 'EUR' },
    })
    const [dollars, euros] = portfolio.totals(portfolio.books)

    expect(dollars).toMatchObject({
        currency: 'USD',
        value: 4100,
        day: 100,
        dayPercent: 10,
        open: 0,
    })
    expect(dollars?.accounts.map(({ id }) => id)).toEqual(['one', 'two'])
    expect(dollars?.dayWithout.map(({ id }) => id)).toEqual(['two'])
    expect(euros).toMatchObject({ currency: 'EUR', value: 1000 })
    expect(portfolio.books[2]?.balance.state).toBe('failed')
})

test('paper is never in one sum with real money', async () => {
    const { portfolio } = await open({ one: {}, two: {} }, [
        accountOf('one', { mode: 'live' }),
        accountOf('two', { mode: 'paper' }),
    ])

    expect(portfolio.of('live').map(({ account }) => account.id)).toEqual([
        'one',
    ])
})

test('a symbol in several accounts is one holding', async () => {
    const short = { ...LONG, side: 'short', quantity: '-4' }
    const { portfolio, quotes } = await open({
        one: { positions: [LONG] },
        two: { positions: [short] },
    })
    const [holding] = portfolio.holdings(portfolio.books)
    expect(holding).toMatchObject({ quantity: 6, profit: null })

    // One subscription is enough for both, and tells both.
    expect(quotes).toHaveBeenCalledTimes(1)
    quotes.mock.calls[0]?.[2]({ symbol: 'AAPL', last: '101' } as Quote)
    expect(portfolio.holdings(portfolio.books)).toMatchObject([
        { price: 101, profit: 6, currency: 'USD' },
    ])
})

test('the newest orders of all accounts come first', async () => {
    const { portfolio } = await open({ one: {}, two: {} })
    const [one, two] = portfolio.books
    one?.keepOrders([
        orderWith({ id: 'old', createdAt: new Date('2027-01-04T10:00:00Z') }),
    ])
    two?.keepOrders([orderWith({ id: 'new' })])

    expect(
        portfolio.working(portfolio.books).map(({ order }) => order.id),
    ).toEqual(['new', 'old'])
})

test('a book that is closed reads no more', async () => {
    const { portfolio, quotes } = await open({ one: { positions: [LONG] } })
    const stop = quotes.mock.results[0]?.value
    portfolio.close()
    await Promise.resolve()

    expect(stop).toHaveBeenCalledTimes(1)
})

test('shared quotes ask for a symbol once, and tell a new one the last price', async () => {
    const stops: string[] = []
    const asked: string[][] = []
    let say = (_quote: Quote) => {}
    const stream = {
        quotesOf: () => undefined,
        quotes: (_: unknown, symbols: string[], onQuote: typeof say) => {
            asked.push(symbols)
            say = onQuote

            return () => stops.push(symbols.join())
        },
    } as unknown as LiveStream
    const shared = new SharedQuotes(stream)
    const first = vi.fn()
    shared.quotes('one', ['ES'], first)
    await Promise.resolve()
    const quote = { symbol: 'ES', last: '7400' } as Quote
    say(quote)

    const second = vi.fn()
    shared.quotes('two', ['ES'], second)
    await Promise.resolve()
    expect(second).toHaveBeenCalledWith(quote)
    expect(asked).toEqual([['ES']])

    const stop = shared.quotes('three', ['NQ'], vi.fn())
    await Promise.resolve()
    expect(asked).toEqual([['ES'], ['ES', 'NQ']])
    expect(stops).toEqual(['ES'])
    stop()
    await Promise.resolve()
    expect(asked.at(-1)).toEqual(['ES'])
})

test('reads an account when it is added, and only once', async () => {
    const { portfolio } = await open({ one: {}, two: {} }, [accountOf('one')])
    expect(portfolio.books).toHaveLength(1)
    const book = portfolio.add(accountOf('two'))
    expect(portfolio.add(accountOf('two'))).toBe(book)
    expect(portfolio.books.map(({ account }) => account.id)).toEqual([
        'one',
        'two',
    ])
    await vi.waitFor(() => expect(book.read).toBe('ready'))
})
