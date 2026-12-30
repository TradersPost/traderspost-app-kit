// The copier against the mock, with real books and streams: what counts is what each account has in the end, and how often it was asked.
import {
    AccountBook,
    Capabilities,
    keyOfPosition,
    openAccounts,
    RejectedError,
    SharedQuotes,
} from '@traderspost/accounts'
import {
    APITimeoutError,
    createClient,
    type TradersPostClient,
} from '@traderspost/sdk'
import { test as base, expect, vi } from 'vitest'
import { type MockAccount, startMock } from '../../mock/src/index.ts'
import { Copier } from '../src/copier.ts'
import type { CopyEvent, CopySettings } from '../src/copy-target.ts'
import { copyText } from '../src/text.ts'

/** Each test has a mock of its own, so that they need not wait for one another, and closes only that. */
const test = (name: string, run: (open: Open) => Promise<void>) =>
    base.concurrent(name, async () => {
        const closers: (() => Promise<void>)[] = []
        try {
            await run((...given) => openWith(closers, ...given))
        } finally {
            await Promise.all(closers.map(close => close()))
        }
    })
type Open = (
    settings: Partial<CopySettings>[],
    accounts?: MockAccount[],
) => ReturnType<typeof openWith>

const SAME: CopySettings = { ratio: 1, max: 10, how: 'orders' }
const MNQ = { symbol: 'MNQH2027', assetClass: 'futures' } as const
const KEY = keyOfPosition(MNQ)
const PAPER: MockAccount = { broker: 'traderspost', mode: 'paper' }
const TRADOVATE: MockAccount = { broker: 'tradovate', mode: 'paper' }

/** The source, and an account for each of the settings. */
async function openWith(
    closers: (() => Promise<void>)[],
    settings: Partial<CopySettings>[],
    accounts: MockAccount[] = [PAPER, ...settings.map(() => TRADOVATE)],
) {
    const mock = await startMock({ accounts })
    const client = createClient({ baseUrl: mock.url, token: mock.token })
    const { stream, accounts: found } = await openAccounts(client, [
        'read:account',
        'read:trading',
        'write:trading:paper',
        'write:trading:live',
    ])
    const quotes = new SharedQuotes(stream)
    const books = found.map(account => {
        const book = new AccountBook(client, stream, quotes)
        book.follow(account)

        return book
    })
    const capabilities = new Capabilities(client, () => {})
    const events: CopyEvent[] = []
    const [source, ...others] = books
    if (source === undefined) {
        throw new Error('There is no account.')
    }
    const copier = new Copier({
        client,
        capabilities,
        source,
        targets: others.map((book, i) => ({
            book,
            settings: { ...SAME, ...settings[i] },
        })),
        onEvent: event => events.push(event),
    })
    closers.push(async () => {
        copier.close()
        for (const book of books) {
            book.close()
        }
        await mock.close()
    })
    await vi.waitFor(() =>
        expect(
            books.every(
                ({ read, link }) => read === 'ready' && link === 'live',
            ),
        ).toBe(true),
    )
    const [first, ...rest] = mock.accounts.map(({ broker }) => broker)
    if (first === undefined) {
        throw new Error('There is no account.')
    }

    return { copier, client, events, books, first, rest }
}

type Broker = Awaited<ReturnType<typeof openWith>>['first']
const held = (broker: Broker | undefined, symbol: string = MNQ.symbol) => {
    const position = broker?.position(symbol)

    return position === undefined
        ? 0
        : Number(position.quantity) * (position.side === 'short' ? -1 : 1)
}
const working = (broker: Broker | undefined) =>
    (broker?.orders({ isOnlyOpen: true }) ?? []).flatMap(order =>
        [order, ...order.legs].filter(({ status }) =>
            ['new', 'held'].includes(status),
        ),
    )
const all = (broker: Broker | undefined) => broker?.orders() ?? []
const soon = (check: () => void) =>
    vi.waitFor(check, { timeout: 4_000, interval: 20 })
/** Long enough for anything that should not happen to have happened. */
const quiet = (ms = 400) => new Promise(resolve => setTimeout(resolve, ms))

const market = (side: 'buy' | 'sell', quantity: number) => ({
    ...{ symbol: MNQ.symbol, asset_class: 'futures' },
    side,
    order_type: 'market',
    quantity: String(quantity),
})
const priceOf = (broker: Broker) => {
    broker.send(market('buy', 1))
    const price = Number(broker.position(MNQ.symbol)?.current_price)
    broker.close(MNQ.symbol)

    return Math.round(price)
}
const resting = (
    side: 'buy' | 'sell',
    type: 'limit' | 'stop',
    price: number,
    quantity: number,
    parts: Record<string, unknown> = {},
) => ({
    ...market(side, quantity),
    order_type: type,
    [`${type}_price`]: String(price),
    ...parts,
})
/** Makes the next call of one kind fail, and counts all of them. */
function fail(
    client: TradersPostClient,
    group: 'orders' | 'positions',
    name: string,
    error: unknown,
) {
    const resource = client[group] as unknown as Record<
        string,
        (...given: unknown[]) => Promise<unknown>
    >
    const call = resource[name]?.bind(resource)
    const counted = { calls: 0 }
    resource[name] = async (...given) => {
        if (++counted.calls === 1) {
            throw error
        }

        return call?.(...given)
    }

    return counted
}

test('sends nothing before it is turned on, and nothing of what was there', async open => {
    const { copier, first, rest } = await open([{}])
    first.send(market('buy', 2))
    await quiet()
    copier.start()
    await quiet()

    expect(all(rest[0])).toHaveLength(0)
    // Getting out of what was never copied opens nothing.
    first.close(MNQ.symbol)
    await quiet()
    expect(all(rest[0])).toHaveLength(0)
})

test('copies a market order to each account in its size, once', async open => {
    const { copier, first, rest } = await open([
        {},
        { ratio: 0.5 },
        { ratio: 3, max: 4 },
    ])
    copier.start()
    first.send(market('buy', 3))
    await soon(() => expect(rest.map(one => held(one))).toEqual([3, 1, 4]))
    await quiet()
    expect(rest.map(one => all(one).length)).toEqual([1, 1, 1])
    expect(copier.targets.map(({ differences }) => differences)).toEqual([
        [],
        [],
        [],
    ])

    // In parts, it ends with nothing too.
    for (const left of [2, 1, 0]) {
        first.send(market('sell', 1))
        await soon(() => expect(held(rest[0])).toBe(left))
    }
    await soon(() => expect(rest.map(one => held(one))).toEqual([0, 0, 0]))
})

test('a quick way in and out ends flat everywhere', async open => {
    const { copier, first, rest } = await open([{}, { how: 'fills' }])
    copier.start()
    first.send(market('buy', 2))
    first.send(market('sell', 2))
    first.send(market('sell', 1))
    first.close(MNQ.symbol)
    await quiet(1_500)
    expect(rest.map(one => held(one))).toEqual([0, 0])
    expect(copier.targets.every(({ isBusy }) => !isBusy)).toBe(true)
})

test('turns a position around: closes it, then opens the other side', async open => {
    const { copier, first, rest } = await open([{}])
    copier.start()
    first.send(market('buy', 2))
    await soon(() => expect(held(rest[0])).toBe(2))
    first.send(market('sell', 5))
    await soon(() => expect(held(rest[0])).toBe(-3))
    expect(all(rest[0])).toHaveLength(3)
})

test('copies an order that waits, its changes and its cancel', async open => {
    const { copier, first, rest } = await open([{ ratio: 2 }])
    const low = priceOf(first) - 2_000
    await quiet()
    copier.start()
    const order = first.send(resting('buy', 'limit', low, 1))
    await soon(() => expect(working(rest[0])).toHaveLength(1))
    expect(working(rest[0])[0]).toMatchObject({
        type: 'limit',
        limit_price: String(low),
        quantity: '2',
    })

    first.modify(order, { limit_price: String(low - 10), quantity: '3' })
    await soon(() =>
        expect(working(rest[0])[0]).toMatchObject({
            limit_price: String(low - 10),
            quantity: '6',
        }),
    )
    first.cancel(order)
    await soon(() => expect(working(rest[0])).toHaveLength(0))
    expect(all(rest[0])).toHaveLength(1)
})

test('an entry comes with its exits, and a change of the stop loss is copied', async open => {
    const { copier, first, rest } = await open([{}])
    const price = priceOf(first)
    await quiet()
    copier.start()
    const entry = first.send({
        ...market('buy', 2),
        take_profit: { limit_price: String(price + 2_000) },
        stop_loss: { stop_price: String(price - 2_000) },
    })
    await soon(() => {
        expect(held(rest[0])).toBe(2)
        expect(working(rest[0])).toHaveLength(2)
    })
    await quiet()
    expect(all(rest[0])).toHaveLength(1)

    const stop = entry.legs.find(({ type }) => type === 'stop')
    if (stop === undefined) {
        throw new Error('It has no stop loss.')
    }
    first.modify(stop, { stop_price: String(price - 1_500) })
    await soon(() =>
        expect(
            working(rest[0]).find(({ type }) => type === 'stop')?.stop_price,
        ).toBe(String(price - 1_500)),
    )
    // Getting out by hand takes the exits here with it.
    first.close(MNQ.symbol)
    first.cancel(stop)
    await soon(() => {
        expect(held(rest[0])).toBe(0)
        expect(working(rest[0])).toHaveLength(0)
    })
})

test('a stop loss that is placed later is for what is held here', async open => {
    const { copier, first, rest } = await open([{ ratio: 0.5 }])
    const price = priceOf(first)
    await quiet()
    copier.start()
    first.send(market('buy', 4))
    const stop = first.send(resting('sell', 'stop', price - 2_000, 4))
    await soon(() => expect(working(rest[0])).toHaveLength(1))
    expect(working(rest[0])[0]).toMatchObject({ type: 'stop', quantity: '2' })
    await soon(() => expect(held(rest[0])).toBe(2))

    // Less is held: the stop loss would open a position with the rest.
    first.send(market('sell', 2))
    await soon(() => expect(held(rest[0])).toBe(1))
    await soon(() => expect(working(rest[0])[0]?.quantity).toBe('1'))

    first.cancel(stop)
    await soon(() => expect(working(rest[0])).toHaveLength(0))
    expect(held(rest[0])).toBe(1)
})

test('an exit without a position here is not sent', async open => {
    const { copier, first, rest } = await open([{}])
    const price = priceOf(first)
    first.send(market('buy', 2))
    await quiet()
    copier.start()
    first.send(resting('sell', 'stop', price - 2_000, 2))
    await quiet()
    expect(all(rest[0])).toHaveLength(0)
})

test('is not out of step while the market order of the source fills', async open => {
    const { copier, first, rest, books } = await open([{}])
    copier.start()
    first.send(market('buy', 1))
    await soon(() => expect(held(rest[0])).toBe(1))
    await quiet()
    const [source] = books
    const [order] = [...(source?.orders.values() ?? [])]
    if (source === undefined || order === undefined) {
        throw new Error('There is no order.')
    }
    // As it is when the broker of the source is the slower one.
    source.orders.set(order.id ?? '', {
        ...order,
        status: 'new',
        filledQuantity: '0',
        filledAt: null,
    })
    source.positions.clear()
    source.changed()
    await quiet(1_800)
    expect(copier.targets[0]?.isOutOfStep).toBe(false)
    expect(copier.targets[0]?.differences).toEqual([])
    await quiet()
    expect(all(rest[0])).toHaveLength(1)
})

test('takes back an entry that still waits when the source is out again', async open => {
    const { copier, first, rest, books } = await open([{}])
    const price = priceOf(first)
    await quiet()
    copier.start()
    const order = first.send(resting('buy', 'limit', price - 2_000, 1))
    await soon(() => expect(working(rest[0])).toHaveLength(1))
    // Only the source gets its price.
    order.limit_price = String(price + 2_000)
    await soon(() => expect(held(first)).toBe(1))
    await quiet()
    expect(working(rest[0])).toHaveLength(1)
    await soon(() => expect(copier.targets[0]?.isOutOfStep).toBe(true))
    expect(copier.targets[0]?.differences).toMatchObject([
        { held: 0, should: 1 },
    ])

    first.close(MNQ.symbol)
    await soon(() => expect(working(rest[0])).toHaveLength(0))
    expect(held(rest[0])).toBe(0)
    expect(books[1]?.positions.size).toBe(0)
})

test('keeps the exits of an account that is still in when the source is out', async open => {
    const { copier, first, rest } = await open([{}])
    const price = priceOf(first)
    await quiet()
    copier.start()
    const entry = first.send({
        ...market('buy', 1),
        take_profit: { limit_price: String(price + 2_000) },
        stop_loss: { stop_price: String(price - 2_000) },
    })
    await soon(() => expect(working(rest[0])).toHaveLength(2))
    await quiet()
    // The take profit is filled in the source only, which ends its stop loss.
    Object.assign(entry.legs[0] ?? {}, { limit_price: String(price - 1_000) })
    await soon(() => expect(held(first)).toBe(0))
    await quiet(2_500)

    expect(held(rest[0])).toBe(1)
    expect(working(rest[0])).toHaveLength(2)
    expect(copier.targets[0]?.isOutOfStep).toBe(true)
})

test('copies on the fill when asked to, and when the broker does not take the order', async open => {
    const stock = (parts: Record<string, unknown>) => ({
        symbol: 'BTC-USD',
        asset_class: 'crypto',
        side: 'buy',
        quantity: '0.5',
        ...parts,
    })
    // Coinbase takes no stop orders for coins.
    const { copier, first, rest, events } = await open(
        [{}, { how: 'fills' }],
        [PAPER, { broker: 'coinbase', mode: 'paper' }, PAPER],
    )
    copier.start()
    const order = first.send(
        stock({ order_type: 'stop', stop_price: '9000000' }),
    )
    await soon(() => expect(events).toHaveLength(1))
    await soon(() =>
        expect(events.map(copyText)).toEqual([
            expect.stringMatching(
                /^Not copied: Buy 0.5 BTC-USD.*when it fills\.$/,
            ),
        ]),
    )
    expect(rest.flatMap(all)).toHaveLength(0)
    order.stop_price = '1'
    await soon(() =>
        expect(rest.map(one => held(one, 'BTC-USD'))).toEqual([0.5, 0.5]),
    )
    expect(rest.map(one => all(one).length)).toEqual([1, 1])
})

test('an order without an answer is never sent again, and nothing new is opened until the person looked', async open => {
    const { copier, client, first, rest, events } = await open([{}])
    copier.start()
    const create = fail(
        client,
        'orders',
        'create',
        new APITimeoutError('It took too long.', { outcomeUnknown: true }),
    )
    first.send(market('buy', 1))
    await soon(() => expect(copier.targets[0]?.isUnclear).toBe(true))
    first.send(market('buy', 1))
    await quiet()
    expect(create.calls).toBe(1)
    expect(events.map(({ kind }) => kind)).toEqual(['unclear', 'left'])
    expect(copier.targets[0]?.problem?.kind).toBe('unclear')

    copier.targets[0]?.resume()
    await quiet()
    expect(held(rest[0])).toBe(0)
    first.send(market('buy', 1))
    await soon(() => expect(held(rest[0])).toBe(1))
})

test('a refused order is not tried again, and the way out still works', async open => {
    const { copier, client, first, rest } = await open([{}])
    copier.start()
    first.send(market('buy', 2))
    await soon(() => expect(held(rest[0])).toBe(2))
    const create = fail(
        client,
        'orders',
        'create',
        new RejectedError('Not enough buying power.'),
    )
    first.send(market('buy', 1))
    await soon(() => expect(copier.targets[0]?.problem?.kind).toBe('refused'))
    await quiet()
    expect(create.calls).toBe(1)
    first.close(MNQ.symbol)
    await soon(() => expect(held(rest[0])).toBe(0))
})

test('a paused account gets nothing, and is brought in line with one order', async open => {
    const { copier, first, rest } = await open([{}, {}])
    copier.start()
    const [target, other] = copier.targets
    if (target === undefined || other === undefined) {
        throw new Error('There are no targets.')
    }
    target.pause()
    first.send(market('buy', 2))
    await soon(() => expect(held(rest[1])).toBe(2))
    expect(held(rest[0])).toBe(0)
    target.resume()
    await soon(() => expect(target.isOutOfStep).toBe(true))
    const [difference] = target.differences
    if (difference === undefined) {
        throw new Error('It is in step.')
    }
    await Promise.all([target.match(difference), target.match(difference)])
    await target.match(difference)

    expect(held(rest[0])).toBe(2)
    expect(all(rest[0])).toHaveLength(1)
    await soon(() => expect(target.isOutOfStep).toBe(false))
})

test('takes what works in both for a copy when it is turned on, as after a reload', async open => {
    const { copier, first, rest } = await open([{}])
    const low = priceOf(first) - 2_000
    const order = first.send(resting('buy', 'limit', low, 1))
    rest[0]?.send(resting('buy', 'limit', low, 1))
    rest[0]?.send(resting('buy', 'limit', low - 5, 1))
    await quiet()
    copier.start()
    first.cancel(order)
    await soon(() => expect(working(rest[0])).toHaveLength(1))
    expect(working(rest[0])[0]?.limit_price).toBe(String(low - 5))
})

test('closing one account pauses it, and the others go on', async open => {
    const { copier, first, rest } = await open([{}, {}])
    const price = priceOf(first)
    await quiet()
    copier.start()
    first.send(market('buy', 2))
    first.send(resting('sell', 'stop', price - 2_000, 2))
    rest[0]?.send({
        symbol: 'MESH2027',
        side: 'buy',
        order_type: 'market',
        quantity: '1',
    })
    await soon(() =>
        expect(rest.map(one => working(one).length)).toEqual([1, 1]),
    )
    await copier.targets[0]?.flatten()

    expect(rest[0]?.positions()).toHaveLength(0)
    expect(working(rest[0])).toHaveLength(0)
    expect(copier.targets[0]).toMatchObject({
        isPaused: true,
        gotOut: { positions: [], orders: [], errors: [], isUnclear: false },
    })
    first.send(market('buy', 1))
    await soon(() => expect(held(rest[1])).toBe(3))
    expect(held(rest[0])).toBe(0)
})

test('closes everything everywhere, and is off after', async open => {
    const { copier, first, rest } = await open([{}, { ratio: 2 }])
    const price = priceOf(first)
    await quiet()
    copier.start()
    first.send(market('buy', 2))
    first.send(resting('buy', 'limit', price - 2_000, 1))
    await soon(() =>
        expect(rest.map(one => working(one).length)).toEqual([1, 1]),
    )
    await copier.flattenAll()

    expect(copier.isOn).toBe(false)
    for (const broker of [first, ...rest]) {
        expect(broker.positions()).toHaveLength(0)
        expect(working(broker)).toHaveLength(0)
    }
    first.send(market('buy', 1))
    await quiet()
    expect(rest.map(one => held(one))).toEqual([0, 0])
})

test('closing the source closes the others while it is on', async open => {
    const { copier, first, rest } = await open([{}])
    copier.start()
    first.send(market('buy', 2))
    await soon(() => expect(held(rest[0])).toBe(2))
    await copier.flattenSource()
    await soon(() => expect(held(rest[0])).toBe(0))
    expect(copier.isOn).toBe(true)
})

test('says what is still open, and closes each order one time', async open => {
    const { copier, client, first, rest } = await open([{}])
    copier.start()
    first.send(market('buy', 1))
    await soon(() => expect(held(rest[0])).toBe(1))
    const closeAll = fail(
        client,
        'positions',
        'closeAll',
        new APITimeoutError('It took too long.', { outcomeUnknown: true }),
    )
    await copier.targets[0]?.flatten()
    expect(closeAll.calls).toBe(1)
    expect(copier.targets[0]).toMatchObject({
        isUnclear: true,
        gotOut: { isUnclear: true, positions: [{ quantity: '1' }] },
    })
})

test('what happened while the stream was away gets an account out late, and never in', async open => {
    const { copier, first, rest, events, books } = await open([{}])
    copier.start()
    first.send(market('buy', 2))
    await soon(() => expect(held(rest[0])).toBe(2))
    await quiet()
    const [source] = books
    if (source === undefined) {
        throw new Error('There is no account.')
    }
    source.link = 'lost'
    source.changed()
    first.send(market('sell', 5))
    await quiet()
    expect(held(rest[0])).toBe(2)
    source.link = 'live'
    source.changed()
    await soon(() => expect(held(rest[0])).toBe(0))
    await soon(() => expect(events.at(-1)?.why).toBe('late'))
    await quiet()
    expect(held(rest[0])).toBe(0)
    await soon(() => expect(copier.targets[0]?.isOutOfStep).toBe(true))
})

test('an account that may not trade gets nothing, and an account is not copied to itself', async open => {
    const { copier, client, books } = await open([{ max: 0 }])
    expect(copier.whyNot).toBe('targets')
    expect(copier.targets[0]?.whyNot).toBe('max')
    expect(() => copier.start()).toThrow('targets')
    const [source] = books
    if (source === undefined) {
        throw new Error('There is no account.')
    }
    expect(
        () =>
            new Copier({
                client,
                capabilities: new Capabilities(client, () => {}),
                source,
                targets: [{ book: source, settings: SAME }],
            }),
    ).toThrow('itself')
    expect(KEY).toBe('futures MNQH2027')
})

test('says that a broker does not trade the kind of symbol', async open => {
    const { copier, events, first, rest } = await open(
        [{}],
        [PAPER, { broker: 'tradovate', mode: 'paper' }],
    )
    copier.start()
    const coins = { symbol: 'BTC-USD', asset_class: 'crypto', side: 'buy' }
    first.send({ ...coins, order_type: 'market', quantity: '0.5' })
    await soon(() => expect(events.at(-1)?.why).toBe('elsewhere'))
    first.send({
        ...coins,
        order_type: 'limit',
        limit_price: '100',
        quantity: '5',
    })
    await soon(() => expect(events).toHaveLength(2))
    expect(events[1]?.why).toBe('elsewhere')
    expect(all(rest[0])).toHaveLength(0)
})

/** As a broker tells it that has the exits as orders of their own, and says what they belong to a moment later. */
function tellApart(book: AccountBook) {
    const keep = book.orders.set.bind(book.orders)
    book.orders.set = (id, order) => {
        const alone = { ...order, legs: [] }
        if (order.parentOrderId !== null && !book.orders.has(id)) {
            setTimeout(() => {
                keep(id, alone)
                book.changed()
            }, 200)

            return keep(id, { ...alone, parentOrderId: null })
        }

        return keep(id, alone)
    }
}

for (const type of ['market', 'limit'] as const) {
    test(`a ${type} entry waits for exits that are told apart from it`, async open => {
        const { copier, first, rest, books } = await open([{}])
        const price = priceOf(first)
        await quiet()
        for (const book of books.slice(0, 1)) {
            tellApart(book)
        }
        copier.start()
        first.send({
            ...(type === 'market'
                ? market('buy', 1)
                : resting('buy', 'limit', price - 2_000, 1)),
            take_profit: { limit_price: String(price + 2_000) },
            stop_loss: { stop_price: String(price - 3_000) },
        })
        await soon(() => expect(all(rest[0])).toHaveLength(1))
        await quiet(2_000)
        // One order with both exits, and none of them by itself.
        expect(all(rest[0])).toHaveLength(1)
        expect(all(rest[0])[0]?.legs).toHaveLength(2)
        expect(held(rest[0])).toBe(type === 'market' ? 1 : 0)
    })
}
