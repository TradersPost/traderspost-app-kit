// What an account holds and orders, and the prices, the candles and the options that its broker knows.
import { infoOf, lockOf, type StreamedAccount } from './accounts.ts'
import { isOpen, MockBroker, type MockOrder } from './broker.ts'
import type { Call } from './call.ts'
import type { Handlers } from './connections.ts'
import { dateOf, fitting, listOf, numberOf, pageOf, same } from './lists.ts'
import {
    barsBefore,
    expirations,
    isOption,
    listingOf,
    priceAt,
    quoteOf,
    STRIKES,
    sessionOf,
    strikesOf,
} from './market.ts'
import type { OperationId } from './operations.ts'
import { invalid, Problem } from './problem.ts'
import type { World } from './world.ts'

const submitted = (what: Record<string, unknown>) => ({
    status: 'submitted',
    ...what,
})

/** What can be changed of an order. */
export const MODIFIABLE = [
    'quantity',
    'limit_price',
    'stop_price',
    'trail_amount',
    'trail_percent',
    'time_in_force',
]

const NO_SYMBOL = 'The mock does not have this symbol.'
const noSymbol = () =>
    new Problem(422, 'invalid_symbol', NO_SYMBOL, {
        errors: [{ field: 'symbol', message: NO_SYMBOL }],
    })

/** Only those in the symbols and the asset classes that are asked for. */
const narrowed = <Item extends { symbol: string; asset_class: string }>(
    items: Item[],
    query: URLSearchParams,
): Item[] => {
    const symbols = listOf(query, 'symbols')
    const classes = listOf(query, 'asset_classes')

    return items.filter(
        one =>
            (symbols.length === 0 || symbols.includes(one.symbol)) &&
            (classes.length === 0 || classes.includes(one.asset_class)),
    )
}

/** That the broker takes an order like this at all. */
function checkOrder(account: StreamedAccount, body: Call['body']): void {
    const { name, orderTypes, brackets, durations } = infoOf(account)
    const refused = (field: string, message: string) =>
        new Problem(422, 'order_refused', message, {
            errors: [{ field, message }],
        })
    const symbol = String(body.symbol ?? '')
    const assetClass = listingOf(symbol)?.assetClass
    if (assetClass === undefined) {
        throw noSymbol()
    }
    const types = orderTypes[assetClass]
    if (types === undefined) {
        throw refused('symbol', `${name} does not trade ${assetClass} here.`)
    }
    if (!['buy', 'sell'].includes(String(body.side))) {
        throw invalid('side', 'It must be buy or sell.')
    }
    if (!types.includes(String(body.order_type))) {
        throw refused(
            'order_type',
            `${name} takes ${types.join(', ')} orders for ${assetClass}.`,
        )
    }
    const time = body.time_in_force
    if (typeof time === 'string' && !durations.includes(time)) {
        throw refused(
            'time_in_force',
            `${name} takes orders for ${durations.join(', ')}.`,
        )
    }
    const exits = [body.take_profit, body.stop_loss].filter(Boolean).length
    if (exits > 0 && !brackets.includes(assetClass)) {
        throw refused(
            'order_class',
            `${name} takes no exits with an order for ${assetClass}.`,
        )
    }
    const needed = { bracket: 2, oto: 1, simple: 0 }[String(body.order_class)]
    if (needed !== undefined && needed !== exits) {
        throw refused(
            'order_class',
            'A bracket has both exits, oto has one, and a simple order none.',
        )
    }
}

/** What stands in the way of an order that opens a position. */
function blocksOf(account: StreamedAccount, order: MockOrder): string[] {
    const lock = lockOf(account)

    return lock !== null && account.broker.isEntry(order)
        ? [`Entries are locked until ${new Date(lock).toISOString()}.`]
        : []
}

function sending(call: Call, account: StreamedAccount) {
    const { broker, mode } = account
    checkOrder(account, call.body)
    const draft = broker.draft(call.body)
    const blocks = blocksOf(account, draft)
    const price = Number(
        draft.limit_price ?? draft.stop_price ?? priceAt(draft.symbol),
    )
    const worth = Number(listingOf(draft.symbol)?.pointValue ?? 1)
    const plan = {
        mode,
        order: draft,
        estimated: {
            price: String(price),
            quantity: draft.quantity,
            notional: (price * worth * Number(draft.quantity)).toFixed(2),
        },
        warnings: [],
        blocked_by: blocks,
    }

    return call.answer(plan, () => {
        const [block] = blocks
        if (block !== undefined) {
            throw new Problem(409, 'entry_locked', block)
        }

        return submitted({ order: broker.send(call.body), warnings: [] })
    })
}

function openOrder(broker: MockBroker, id: string): MockOrder {
    const order = broker.order(id)
    if (order === undefined) {
        throw new Problem(404, 'order_not_found', 'There is no such order.')
    }
    if (!isOpen(order)) {
        throw new Problem(
            409,
            'order_not_modifiable',
            `The order is ${order.status}.`,
        )
    }

    return order
}

function changing(call: Call, account: StreamedAccount) {
    const { broker } = account
    const { mode: _, ...changes } = call.body
    const order = openOrder(broker, call.name('order_id'))
    const unknown = Object.keys(changes).find(one => !MODIFIABLE.includes(one))
    if (unknown !== undefined) {
        throw new Problem(
            422,
            'unsupported_modify_field',
            `The ${unknown} of an order cannot be changed.`,
        )
    }
    const hasNewId = infoOf(account).isReplacing === true
    const previous = order.id

    return call.answer(
        {
            previous_order_id: previous,
            modify_returns_new_order_id: hasNewId,
            order: MockBroker.changed(order, changes),
            warnings: [],
        },
        () => {
            const changed = broker.modify(order, changes)

            return submitted({
                previous_order_id: previous,
                order_id: changed.id,
                has_new_order_id: hasNewId,
                order: changed,
                warnings: [],
            })
        },
    )
}

function openPosition(broker: MockBroker, symbol: string) {
    const position = broker.position(symbol)
    if (position === undefined) {
        throw new Problem(
            404,
            'position_not_found',
            'There is no open position in it.',
        )
    }

    return position
}

function closingAll(call: Call, { broker }: StreamedAccount) {
    const positions = narrowed(broker.positions(), call.query)

    return call.answer(
        { would_close: positions, count: positions.length },
        () =>
            submitted({
                complete: true,
                stopped: false,
                closed: positions.map(position => ({
                    position,
                    order: broker.close(position.symbol),
                })),
                failed: [],
                unknown_symbols: [],
                not_attempted_symbols: [],
            }),
    )
}

function cancelingAll(call: Call, { broker }: StreamedAccount) {
    const orders = narrowed(broker.orders({ isOnlyOpen: true }), call.query)

    return call.answer({ would_cancel: orders, count: orders.length }, () => {
        for (const order of orders) {
            broker.cancel(order)
        }

        return submitted({
            complete: true,
            stopped: false,
            canceled_order_ids: orders.map(order => order.id),
            failed: [],
            unknown_order_ids: [],
            not_attempted_order_ids: [],
        })
    })
}

function barsOf(query: URLSearchParams) {
    const symbol = query.get('symbol') ?? ''
    const listing = listingOf(symbol)
    if (listing === undefined) {
        throw noSymbol()
    }
    if (isOption(listing)) {
        throw new Problem(
            422,
            'bars_not_available',
            'There are no bars of options.',
        )
    }
    const momentOf = (name: string): number | undefined => {
        const given = query.get(name)
        if (given !== null && Number.isNaN(Date.parse(given))) {
            throw invalid(name, 'It must be a date with a time.')
        }

        return given === null ? undefined : Date.parse(given)
    }
    const timeframe = query.get('timeframe') ?? '1d'
    const isExtended = query.get('session') === 'extended'
    const isLong = ['1d', '1w', '1mo'].includes(timeframe)
    const { bars, olderEnd } = barsBefore(
        listing,
        timeframe,
        numberOf(query, 'limit', { most: 2_000, usual: 500 }),
        momentOf('end'),
        { from: momentOf('start') ?? 0, isExtended },
    )

    return {
        symbol,
        asset_class: listing.assetClass,
        timeframe,
        session: sessionOf(listing, isExtended && !isLong),
        data: bars,
        older_end: olderEnd,
    }
}

/** That the broker has options on it. */
function optionRoot(account: StreamedAccount, query: URLSearchParams): string {
    const { name, orderTypes } = infoOf(account)
    if (!('option' in orderTypes)) {
        throw new Problem(
            422,
            'broker_does_not_support_options',
            `${name} has no options.`,
        )
    }

    return query.get('symbol') ?? ''
}

function optionDates(root: string, query: URLSearchParams) {
    const listing = listingOf(root)
    const isListed = ['us_equity', 'index'].includes(listing?.assetClass ?? '')
    const data = isListed
        ? fitting(expirations(), query, { expiration_type: same('type') }).map(
              one => ({ ...one, roots: [root] }),
          )
        : []

    return { data, total: data.length, truncated: false }
}

function optionStrikes(root: string, query: URLSearchParams) {
    if (listingOf(root) === undefined) {
        throw noSymbol()
    }
    const count = numberOf(query, 'strike_count', { most: STRIKES, usual: 12 })

    return {
        data: strikesOf(
            root,
            dateOf(query, 'expiration_date') ?? '',
            query.get('option_type') === 'put' ? 'put' : 'call',
            count,
        ),
        total: STRIKES,
        truncated: count < STRIKES,
    }
}

export function tradingHandlers(world: World) {
    /** A read at the broker of an account. */
    const inAccount =
        (read: (account: StreamedAccount, call: Call) => unknown) =>
        (call: Call) => {
            const account = world.account(call)
            world.reach(account)

            return read(account, call)
        }
    /** A change at the broker, for which the token needs the permission of that side. */
    const change = (act: (call: Call, account: StreamedAccount) => unknown) =>
        inAccount((account, call) => {
            call.needsSides([account.mode])

            return act(call, account)
        })
    const quoted = (read: (account: StreamedAccount, call: Call) => unknown) =>
        inAccount((account, call) => {
            const { name, isWithoutMarketData } = infoOf(account)
            if (isWithoutMarketData) {
                throw new Problem(
                    422,
                    'broker_does_not_support_quotes',
                    `${name} does not support quotes.`,
                )
            }

            return read(account, call)
        })

    return {
        getConnectionAccountBrokerAccount: inAccount(({ broker }) =>
            broker.account(),
        ),
        listConnectionAccountBars: inAccount((_, { query }) => barsOf(query)),
        listMarketDataBars: call => {
            if (!['massive', 'traderspost'].includes(call.name('source'))) {
                throw invalid('source', 'It must be massive or traderspost.')
            }

            return barsOf(call.query)
        },
        getConnectionAccountQuote: quoted((_, { query }) => {
            const symbol = query.get('symbol') ?? ''
            const quote = quoteOf(symbol)
            if (quote === null) {
                throw noSymbol()
            }

            return quote
        }),
        listConnectionAccountQuotes: quoted((_, { query }) => {
            const symbols = listOf(query, 'symbols')

            return {
                data: symbols.map(quoteOf).filter(one => one !== null),
                missing: symbols.filter(one => !listingOf(one)),
            }
        }),
        listConnectionAccountOptionExpirations: inAccount((account, call) =>
            optionDates(optionRoot(account, call.query), call.query),
        ),
        listConnectionAccountOptionStrikes: inAccount((account, call) =>
            optionStrikes(optionRoot(account, call.query), call.query),
        ),

        listConnectionAccountOrders: inAccount(({ broker }, { query }) => {
            const status = query.get('status') ?? 'open'
            const open = broker.orders({ isOnlyOpen: true })
            const orders = broker
                .orders()
                .filter(
                    one =>
                        status === 'all' ||
                        open.includes(one) === (status === 'open'),
                )

            return pageOf(narrowed(orders, query), query)
        }),
        getConnectionAccountOrder: inAccount(({ broker }, call) => {
            const order = broker.order(call.name('order_id'))
            if (order === undefined) {
                throw new Problem(
                    404,
                    'order_not_found',
                    'There is no such order.',
                )
            }

            return order
        }),
        createConnectionAccountOrder: change(sending),
        modifyConnectionAccountOrder: change(changing),
        cancelConnectionAccountOrder: change((call, { broker }) => {
            const order = openOrder(broker, call.name('order_id'))

            return call.answer({ would_cancel: order }, () => {
                broker.cancel(order)

                return submitted({ canceled_order_id: order.id })
            })
        }),
        cancelAllConnectionAccountOrders: change(cancelingAll),

        listConnectionAccountPositions: inAccount(({ broker }, { query }) =>
            pageOf(narrowed(broker.positions(), query), query),
        ),
        getConnectionAccountPosition: inAccount(({ broker }, call) =>
            openPosition(broker, call.name('symbol')),
        ),
        closeConnectionAccountPosition: change((call, { broker }) => {
            const symbol = call.name('symbol')
            const position = openPosition(broker, symbol)

            return call.answer({ would_close: position }, () =>
                submitted({ position, order: broker.close(symbol) }),
            )
        }),
        closeAllConnectionAccountPositions: change(closingAll),
    } satisfies Partial<Handlers<OperationId>>
}
