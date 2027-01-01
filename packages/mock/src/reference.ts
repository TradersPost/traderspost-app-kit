// What is the same for every account: the customer, the brokers and what they can do, the symbols, the hours of the markets, and what stocks paid.
import type { StreamedAccount } from './accounts.ts'
import { BROKERS, brokerOf, type MockBrokerInfo } from './brokers.ts'
import type { Call } from './call.ts'
import type { Handlers } from './connections.ts'
import {
    dayOf,
    type Hours,
    hoursOf,
    inNewYork,
    isoDay,
    lastOpen,
    newYorkDay,
    nextClose,
    nextOpen,
    stockDayOf,
} from './hours.ts'
import { dateOf, fitting, pageOf, same } from './lists.ts'
import {
    isAlwaysOpen,
    LISTINGS,
    type Listing,
    listingOf,
    now,
} from './market.ts'
import type { OperationId } from './operations.ts'
import { invalid, only } from './problem.ts'
import { CUSTOMER } from './stream.ts'
import { MODIFIABLE } from './trading.ts'
import type { World } from './world.ts'

const DAY = 86_400_000

/** The customer. */
const ACCOUNT = {
    id: CUSTOMER,
    name: 'Mock account',
    status: 'paid',
    timezone: 'America/New_York',
    is_active: true,
}

// ------------------------------------------------------------------------------------------------------------ brokers

const brokerBody = ({
    id,
    slug,
    name,
    orderTypes,
    modes = ['live', 'paper'],
    isPropFirm = false,
    platform,
}: MockBrokerInfo) => ({
    id,
    slug,
    name,
    is_prop_firm: isPropFirm,
    supports_oauth: true,
    modes,
    powered_by: platform === undefined ? [] : [platform],
    asset_classes: Object.keys(orderTypes),
    logo_url: null,
})

function capabilitiesOf(info: MockBrokerInfo, asked: string | null) {
    const { modes, asset_classes: classes, id, slug, name } = brokerBody(info)
    const assetClass = asked ?? classes[0] ?? ''
    const orderTypes = info.orderTypes[assetClass] ?? []
    const charted = info.isWithoutMarketData ? [] : classes
    const canShort = !(info.withoutShorts ?? []).includes(assetClass)

    return {
        id,
        slug,
        name,
        modes,
        asset_classes: classes,
        supports_oauth: true,
        supports_shorting: canShort,
        supports_fractional: assetClass === 'crypto',
        supports_quotes: !info.isWithoutMarketData,
        supports_trailing_stop: orderTypes.includes('trailing_stop'),
        bracket_orders_enabled: info.brackets.includes(assetClass),
        supported_order_types: orderTypes,
        supported_entry_order_types: orderTypes,
        supported_short_order_types: canShort ? orderTypes : [],
        time_in_forces: info.durations,
        default_time_in_force: info.durations[0],
        order_classes: info.brackets.includes(assetClass)
            ? ['simple', 'bracket', 'oto']
            : ['simple'],
        extended_hours: assetClass === 'us_equity',
        options_support: 'option' in info.orderTypes,
        index_options_support: 'index_options' in info.orderTypes,
        futures_support: 'futures' in info.orderTypes,
        trailing_stop_leg_support: false,
        supported_modify_fields: MODIFIABLE,
        supported_modify_time_in_forces: info.durations,
        non_modifiable_order_statuses: [],
        non_modifiable_order_types: [],
        modify_returns_new_order_id: info.isReplacing === true,
        supports_account_cash_balance: true,
        supports_account_buying_power: true,
        supports_position_pl: true,
        supports_position_day_pl: info.saysWorth === true,
        supports_position_average_entry_price: true,
        supports_bulk_cancel_orders: true,
        supports_bulk_close_positions: true,
        supports_live_quotes: !info.isWithoutMarketData,
        supports_live_trade_updates: true,
        supports_account_day_pl: true,
        supports_account_open_pl: true,
        supports_account_trailing_drawdown: false,
        equity_includes_open_pl: true,
        supports_closed_orders: true,
        supports_fills: true,
        supports_order_by_id: true,
        supports_cancel_orders_on_close: false,
        reports_order_fees: info.fee !== undefined,
        modes_without_order_fees: [],
        supported_order_statuses: [
            'new',
            'held',
            'accepted',
            'partially_filled',
            'filled',
            'canceled',
            'rejected',
            'expired',
            ...(info.isReplacing ? ['replaced'] : []),
        ],
        trailing_stop_min_percent: null,
        trailing_stop_max_percent: null,
        trailing_stop_whole_percent: false,
        fractional_max_decimals: 6,
        min_order_notional: null,
        supported_quote_currencies: [],
        default_quote_currency: null,
        supports_gtc_extended_hours: false,
        supports_gtc_market: true,
        supports_gtc_sell_short: true,
        supports_queueing_after_close: true,
        supports_multiple_orders_at_once: true,
        supports_auto_submit: true,
        netting_asset_classes: info.netting ?? [],
        default_mode: modes.includes('paper') ? 'paper' : 'live',
        requires_mode_choice: modes.length > 1,
        supports_both_modes: modes.length > 1,
        is_market_data_source: !info.isWithoutMarketData,
        support_email: null,
        default_symbol:
            LISTINGS.find(one => one.assetClass === assetClass)?.symbol ?? null,
        supports_strategy_subscribing: info.isPropFirm !== true,
        supports_strategy_subscribing_auto_submit: info.isPropFirm !== true,
        live_quote_asset_classes: charted,
        live_quote_modes: info.isWithoutMarketData ? [] : modes,
        delayed_live_quote_modes: [],
        live_trade_update_modes: modes,
        historical_bar_asset_classes: charted,
        live_bar_asset_classes: charted,
    }
}

// ------------------------------------------------------------------------------------------------------------ symbols

const idOf = (group: number, place: number) =>
    `00000000-0000-4000-${group}-${String(place).padStart(12, '0')}`

/** The third Friday of the month of a quarterly contract, as ESH2027. */
function lastDayOf(contract: string): string {
    const [, code = 'H', year] = /([HMUZ])(\d{4})$/.exec(contract) ?? []
    const month = 'HMUZ'.indexOf(code) * 3 + 2
    const first = new Date(Date.UTC(Number(year), month, 1)).getUTCDay()

    return isoDay(Date.UTC(Number(year), month, 15 + ((12 - first) % 7)))
}

const contractBody = (group: number, place: number, name?: string) =>
    name === undefined
        ? null
        : {
              id: idOf(group, place),
              name,
              expiration_date: lastDayOf(name),
          }

/** The id of a symbol goes by its place among all of them, so that it is the same in every search. */
const tickerBody = (one: Listing, place: number) => ({
    id: idOf(9000, place),
    name: one.symbol,
    asset_class: one.assetClass,
    exchange: one.exchange ?? null,
    status: 'active',
    description: one.about,
    expiration_date: null as string | null,
    point_value: one.pointValue,
    min_move: one.minMove,
    current_contract: contractBody(9001, place, one.contract),
    next_contract: contractBody(9002, place, one.nextContract),
})
type TickerBody = ReturnType<typeof tickerBody>

/** A future, and its contracts as symbols of their own. */
const withContracts = (ticker: TickerBody): TickerBody[] => [
    ticker,
    ...[ticker.current_contract, ticker.next_contract]
        .filter(one => one !== null)
        .map(contract => ({
            ...ticker,
            ...contract,
            current_contract: null,
            next_contract: null,
        })),
]

function tickersFor(world: World, { query }: Call) {
    const typed = (query.get('query') ?? '').toUpperCase()
    const wanted = query.get('connection_account_id')
    const account =
        wanted === null
            ? null
            : only(world.accountAt(wanted), 'connection account')
    const tickers = LISTINGS.map(tickerBody).filter(
        one => account === null || trades(account, one.asset_class),
    )
    const all =
        query.get('include_contracts') === 'true'
            ? tickers.flatMap(withContracts)
            : tickers
    const found = fitting(
        all.filter(({ name, description, current_contract: contract }) =>
            [name, contract?.name ?? '', description.toUpperCase()].some(
                (text, i) =>
                    i === 2 ? text.includes(typed) : text.startsWith(typed),
            ),
        ),
        query,
        { asset_class: same('asset_class'), exchange: same('exchange') },
    )

    return pageOf(found, query)
}

const trades = ({ slug }: StreamedAccount, assetClass: string): boolean => {
    const classes = Object.keys(brokerOf(slug)?.orderTypes ?? {})

    return classes.includes(
        assetClass === 'index' ? 'index_options' : assetClass,
    )
}

// ------------------------------------------------------------------------------------------------------------ markets

const TIMEZONES: Record<string, string> = {
    crypto: 'UTC',
    crypto_futures: 'UTC',
    futures: 'America/Chicago',
}
const kindOf = (assetClass: string): string =>
    assetClass === 'crypto_futures' ? 'crypto' : assetClass
const iso = (at: number): string => new Date(at).toISOString()

/** The market that is asked for. */
const marketOf = ({ query }: Call): string =>
    query.get('asset_class') ?? 'us_equity'

const about = (assetClass: string) => ({
    asset_class: assetClass,
    timezone: TIMEZONES[assetClass] ?? 'America/New_York',
    holidays_covered: !['futures', 'forex'].includes(assetClass),
})

function clockFor(call: Call) {
    const assetClass = marketOf(call)
    const kind = kindOf(assetClass)
    const at = now()
    if (isAlwaysOpen(kind)) {
        return {
            ...about(assetClass),
            timestamp: iso(at),
            is_market_day: true,
            phase: 'core',
            phase_until: null,
            next_market_open: null,
            next_market_close: null,
        }
    }
    const today = newYorkDay(at)
    const day = kind === 'us_equity' ? stockDayOf(today) : null
    const isOpen = lastOpen(kind, at) === at
    const around = [
        ['pre', day?.pre] as const,
        ['post', day?.post] as const,
    ].find(([, hours]) => hours && at >= hours.open && at < hours.close)
    const open = nextOpen(kind, at)
    const close = nextClose(kind, at)
    const nextPre = [0, 1, 2, 3, 4, 5]
        .map(days => stockDayOf(today + days * DAY)?.pre.open ?? 0)
        .find(one => one > at)

    return {
        ...about(assetClass),
        timestamp: iso(at),
        is_market_day: hoursOf(kind, today) !== null,
        phase: isOpen ? 'core' : (around?.[0] ?? 'closed'),
        phase_until: iso(
            isOpen
                ? close
                : (around?.[1]?.close ??
                      (kind === 'us_equity' ? (nextPre ?? open) : open)),
        ),
        next_market_open: iso(open),
        next_market_close: iso(close),
    }
}

/** A day of a market that is always open, by the clock of that market. */
function allDay(kind: string, day: number): Hours {
    if (kind === 'crypto') {
        return { open: day, close: day + DAY }
    }
    // Midnight in Chicago is one in New York.
    const minutes = kind === 'futures' ? 60 : 0

    return {
        open: inNewYork(day, minutes),
        close: inNewYork(day + DAY, minutes),
    }
}

function calendarFor(call: Call) {
    const assetClass = marketOf(call)
    const kind = kindOf(assetClass)
    const { query } = call
    const from = Date.parse(
        dateOf(query, 'start_date') ?? isoDay(newYorkDay(now())),
    )
    const to = Date.parse(
        dateOf(query, 'end_date') ?? isoDay(dayOf(from) + 7 * DAY),
    )
    if (to < from || to - from > 365 * DAY) {
        throw invalid('end_date', 'The range holds between 1 and 366 days.')
    }
    const days = Array.from(
        { length: (to - from) / DAY + 1 },
        (_, i) => from + i * DAY,
    )

    return {
        ...about(assetClass),
        data: days.flatMap(day => {
            const isAlways = isAlwaysOpen(kind, inNewYork(day, 0))
            const hours = isAlways ? allDay(kind, day) : hoursOf(kind, day)
            const stock =
                kind === 'us_equity' && !isAlways ? stockDayOf(day) : null

            return hours === null
                ? []
                : [
                      {
                          date: isoDay(day),
                          pre_start: stock && iso(stock.pre.open),
                          pre_end: stock && iso(stock.pre.close),
                          core_start: iso(hours.open),
                          core_end: iso(hours.close),
                          post_start: stock && iso(stock.post.open),
                          post_end: stock && iso(stock.post.close),
                          early_close: isAlways
                              ? false
                              : (stockDayOf(day)?.closesEarly ??
                                (kind === 'option' ? false : null)),
                      },
                  ]
        }),
    }
}

/** How much a stock pays each quarter. Invented, as all of it is. */
const DIVIDENDS: Record<string, number> = {
    AAPL: 0.26,
    MSFT: 0.91,
    SPY: 1.83,
    QQQ: 0.79,
    JPM: 1.5,
    KO: 0.51,
    F: 0.15,
    IWM: 0.62,
}
const SPLITS = [
    { symbol: 'NVDA', years: 2, from: 1, to: 10 },
    { symbol: 'TSLA', years: 4, from: 1, to: 3 },
    { symbol: 'AMZN', years: 4, from: 1, to: 20 },
    { symbol: 'GOOGL', years: 4, from: 1, to: 20 },
    { symbol: 'F', years: 1, from: 10, to: 1 },
    // One that is announced.
    { symbol: 'META', years: 0, from: 1, to: 5 },
]

/** The dividends of three years, and the next one. */
function dividends() {
    const date = new Date(now())
    const first = date.getUTCFullYear() * 4 + Math.floor(date.getUTCMonth() / 3)

    return Object.entries(DIVIDENDS)
        .flatMap(([symbol, amount], place) =>
            Array.from({ length: 13 }, (_, i) => {
                const quarter = first + 1 - i
                const year = Math.floor(quarter / 4)
                const day = Date.UTC(year, (quarter % 4) * 3 + 1, 5 + place)
                const paid = (amount * 0.96 ** Math.floor(i / 4)).toFixed(2)

                return {
                    symbol,
                    ex_dividend_date: isoDay(day),
                    declaration_date: isoDay(day - 14 * DAY),
                    record_date: isoDay(day),
                    pay_date: isoDay(day + 10 * DAY),
                    cash_amount: paid,
                    split_adjusted_cash_amount: i === 0 ? null : paid,
                    currency: 'USD',
                    frequency: 4,
                    distribution_type: 'recurring',
                    historical_adjustment_factor: null,
                }
            }),
        )
        .toSorted((a, b) =>
            b.ex_dividend_date.localeCompare(a.ex_dividend_date),
        )
}

const splits = () =>
    SPLITS.map(({ symbol, years, from, to }) => {
        const day = new Date(now() + (years === 0 ? 30 * DAY : 0))
        day.setUTCFullYear(day.getUTCFullYear() - years)

        return {
            symbol,
            execution_date: isoDay(day.getTime()),
            split_from: String(from),
            split_to: String(to),
            adjustment_type: to > from ? 'forward_split' : 'reverse_split',
            historical_adjustment_factor: String(from / to),
        }
    }).toSorted((a, b) => b.execution_date.localeCompare(a.execution_date))

/** A page of what happened to stocks, narrowed by the day in a field. */
function eventsFor<Item extends { symbol: string }>(
    { query }: Call,
    items: Item[],
    field: keyof Item,
) {
    dateOf(query, 'start_date')
    dateOf(query, 'end_date')

    return pageOf(
        fitting(items, query, {
            symbol: same('symbol'),
            start_date: (one, wanted) => String(one[field]) >= wanted,
            end_date: (one, wanted) => String(one[field]) <= wanted,
        }),
        query,
    )
}

export function referenceHandlers(world: World) {
    return {
        getAccount: () => ACCOUNT,
        listBrokers: ({ query }) => pageOf(BROKERS.map(brokerBody), query),
        getBroker: call => brokerBody(only(brokerOf(call.id), 'broker')),
        getBrokerCapabilities: call =>
            capabilitiesOf(
                only(brokerOf(call.id), 'broker'),
                call.query.get('asset_class'),
            ),
        listTickers: call => tickersFor(world, call),
        getTicker: call =>
            only(
                LISTINGS.map(tickerBody)
                    .flatMap(withContracts)
                    .find(({ id }) => id === call.id),
                'ticker',
            ),
        getMarketClock: clockFor,
        getMarketCalendar: calendarFor,
        listStockDividends: call =>
            eventsFor(call, dividends(), 'ex_dividend_date'),
        listStockSplits: call => eventsFor(call, splits(), 'execution_date'),
    } satisfies Partial<Handlers<OperationId>>
}

/** Whether the market of a symbol is open, as a signal is told. */
export function marketHoursOf(symbol: string) {
    const assetClass = listingOf(symbol)?.assetClass ?? 'us_equity'
    const at = now()
    const isAlways = isAlwaysOpen(assetClass)

    return {
        asset_class: assetClass,
        always_open: isAlways,
        open: isAlways || lastOpen(assetClass, at) === at,
        checked_at: iso(at),
        next_open: isAlways ? null : iso(nextOpen(assetClass, at)),
        next_close: isAlways ? null : iso(nextClose(assetClass, at)),
        error: null,
        failure: null,
        message: null,
    }
}
