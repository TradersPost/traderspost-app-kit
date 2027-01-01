// The results of the last months, as Analytics of TradersPost has them: round trips at the prices of the mock, and what they add up to. They are the same
// on every start of a day. What is bought and sold again while the mock runs comes to them.

import type { StreamedAccount } from './accounts.ts'
import type { RoundTrip } from './broker.ts'
import { stockDayOf } from './hours.ts'
import {
    clockOf,
    listOf,
    pageOf,
    rangeOf,
    shifted,
    weekdayOf,
} from './lists.ts'
import { listingOf, now, priceAt } from './market.ts'
import { invalid } from './problem.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAYS_BACK = 200
const TIMEZONE = 'America/New_York'
/** What is traded at each broker. */
const SYMBOLS: Record<string, string[]> = {
    traderspost: ['AAPL', 'NVDA', 'TSLA', 'SPY', 'MSFT', 'AMZN'],
    alpaca: ['AAPL', 'QQQ', 'NVDA', 'TSLA'],
    coinbase: ['BTC-USD', 'ETH-USD', 'SOL-USD'],
    ts: ['SPY', 'QQQ', 'MES', 'AAPL'],
    tradovate: ['MNQ', 'MES', 'ES', 'GC', 'CL'],
    tradier: ['SPY', 'AMD', 'META', 'JPM', 'QQQ'],
    ibkr: ['GOOGL', 'KO', 'JPM', 'F', 'IWM'],
    kraken: ['ETH-USD', 'BTC-USD', 'DOGE-USD', 'LTC-USD'],
    oanda: ['EUR/USD', 'GBP/USD', 'USD/JPY', 'AUD/USD'],
    topstep: ['MNQ', 'MES', 'M2K', 'NQ'],
}
/** Where every third result is of an option. */
const OPTION_BROKERS = ['tradier']

export interface MockTrade {
    id: string
    connection_account_id: string
    mode: string
    symbol: string
    asset_class: string
    side: 'buy' | 'sell'
    status: 'open' | 'closed' | 'expired'
    quantity: string
    entry_at: string
    exit_at: string | null
    net_pnl: string | null
    gross_pnl: string | null
    settlement_pending: boolean
    entry_strategy_id: string | null
    [field: string]: unknown
}

/** One that is over, and whose result is known. */
type Done = MockTrade & {
    exit_at: string
    net_pnl: string
    gross_pnl: string
}

/** What a result came from, when that was a strategy. */
export interface Owner {
    strategy: string
    subscription: string | null
}

/** Who trades a symbol in an account, and what the strategies are called. */
export interface Owners {
    of: (account: string, root: string) => Owner | null
    nameOf: (strategy: string) => string | null
}

/** The same numbers between 0 and 1 for the same seed. */
function randomOf(seed: number): () => number {
    let state = seed

    return () => {
        state = (state + 0x6d2b79f5) | 0
        let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
        mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)

        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296
    }
}

const sum = (numbers: number[]): number =>
    numbers.reduce((all, one) => all + one, 0)
const money = (amount: number): string => amount.toFixed(2)
const netOf = (trades: Done[]) =>
    sum(trades.map(({ net_pnl }) => Number(net_pnl)))
const grossOf = (trades: Done[]) =>
    sum(trades.map(({ gross_pnl }) => Number(gross_pnl)))
const totalsOf = (trades: Done[]) => ({
    trade_count: trades.length,
    net_pnl: money(netOf(trades)),
    gross_pnl: money(grossOf(trades)),
})
const grouped = <Key>(
    trades: Done[],
    keyOf: (trade: Done) => Key,
): [Key, Done[]][] => [...Map.groupBy(trades, keyOf)]

export class MockAnalytics {
    #accounts: StreamedAccount[]
    #owners: Owners
    #url: string
    /** The first to close first. Made when they are first asked for. */
    #trades: MockTrade[] | null = null
    /** How many round trips were added. */
    #count = 0

    constructor(accounts: StreamedAccount[], owners: Owners, url: string) {
        this.#accounts = accounts
        this.#owners = owners
        this.#url = url
    }

    /** One more trade that closed just now. */
    add(account: StreamedAccount): void {
        const trades = this.#all()
        const trade = this.#tradeIn(account, trades.length, {
            random: randomOf(trades.length),
            exit: now(),
        })
        trades.push(trade)
    }

    /** What an order that was sent here made or lost. */
    addRoundTrip(account: StreamedAccount, trip: RoundTrip): void {
        const number = 900_000_000 + this.#count++
        this.#all().push(this.#tradeOf(account, number, trip))
    }

    /** Forgets what an account made, as it is gone. */
    forget(account: string): void {
        this.#trades = this.#all().filter(
            one => one.connection_account_id !== account,
        )
    }

    summary(query: URLSearchParams) {
        const trades = this.#asked(query)

        return {
            timezone: TIMEZONE,
            metrics: metricsOf(trades),
            hourly_pnl: byHour(trades).map(([hour, some]) => ({
                hour,
                net_pnl: money(netOf(some)),
            })),
            data_quality: this.#quality(query),
        }
    }

    cumulative(query: URLSearchParams) {
        const trades = this.#asked(query)
        const [from, to] = rangeOf(query)
        const isHourly = from === to
        let total = 0
        const points = grouped(trades, ({ exit_at }) => {
            const { day, hour } = clockOf(exit_at)

            return isHourly
                ? `${day} ${String(hour).padStart(2, '0')}:00:00`
                : day
        }).map(([period, some]) => {
            total += netOf(some)

            return { period, ...totalsOf(some), cumulative_pnl: money(total) }
        })

        return {
            timezone: TIMEZONE,
            period_type: isHourly ? 'hour' : 'day',
            points,
            data_quality: this.#quality(query),
        }
    }

    calendar(query: URLSearchParams) {
        const interval = query.get('interval') ?? 'day'
        const startOf = (day: string) =>
            interval === 'month'
                ? `${day.slice(0, 7)}-01`
                : interval === 'week'
                  ? shifted(day, -weekdayOf(day))
                  : day
        const endOf = (start: string) =>
            interval === 'month'
                ? lastOfMonth(start)
                : interval === 'week'
                  ? shifted(start, 6)
                  : start

        return {
            interval,
            periods: grouped(this.#asked(query), ({ exit_at }) =>
                startOf(clockOf(exit_at).day),
            ).map(([start, some]) => ({
                start_date: start,
                end_date: endOf(start),
                ...totalsOf(some),
            })),
            data_quality: this.#quality(query),
        }
    }

    breakdown(query: URLSearchParams) {
        const by = query.get('group_by')
        const keyOf = {
            symbol: ({ symbol }: Done) => symbol,
            asset_class: ({ asset_class }: Done) => asset_class,
            strategy: ({ entry_strategy_id }: Done) => entry_strategy_id,
            connection_account: ({ connection_account_id }: Done) =>
                connection_account_id,
        }[by ?? '']
        if (keyOf === undefined) {
            throw invalid('group_by', 'This is no kind of group.')
        }
        const accountOf = (key: string | null) =>
            by === 'connection_account'
                ? this.#accounts.find(({ id }) => id === key)
                : undefined

        return {
            group_by: by,
            groups: grouped<string | null>(this.#asked(query), keyOf)
                .map(([key, some]) => ({
                    key,
                    name:
                        accountOf(key)?.name ??
                        (by === 'strategy'
                            ? this.#owners.nameOf(key ?? '')
                            : key),
                    mode: accountOf(key)?.mode ?? null,
                    ...totalsOf(some),
                }))
                .sort((a, b) => Number(b.net_pnl) - Number(a.net_pnl)),
            data_quality: this.#quality(query),
        }
    }

    trades(query: URLSearchParams) {
        const net = ({ net_pnl }: MockTrade) => Number(net_pnl)
        const trades = this.#listed(query)
        const sorted = {
            newest: () => trades.reverse(),
            oldest: () => trades,
            highest_pnl: () => trades.sort((a, b) => net(b) - net(a)),
            lowest_pnl: () => trades.sort((a, b) => net(a) - net(b)),
            symbol: () =>
                trades.sort((a, b) => a.symbol.localeCompare(b.symbol)),
        }[query.get('order_by') ?? 'newest']
        if (sorted === undefined) {
            throw invalid('order_by', 'This is no order for trades.')
        }

        return pageOf(sorted(), query)
    }

    /** Undefined when there is no such trade. */
    trade(id: string): MockTrade | undefined {
        return [...this.#all(), ...this.#open()].find(one => one.id === id)
    }

    /** Those that the numbers are made of, the first to close first. */
    #asked(query: URLSearchParams): Done[] {
        return this.#listed(query).filter(isDone)
    }

    /** Those of the filters, the first to close first. What is still open has no day, and is only given when it is asked for. */
    #listed(query: URLSearchParams): MockTrade[] {
        const [from, to] = rangeOf(query)
        const symbols = query.has('symbols') ? listOf(query, 'symbols') : null
        const isPending = query.get('pending_settlement') === 'true'
        const status = isPending ? null : query.get('status')
        const isOf = (name: string, ...values: unknown[]) =>
            !query.has(name) || values.includes(query.get(name))
        if (query.has('mode') && !query.has('connection_account_id')) {
            throw invalid('mode', 'A mode needs an account.')
        }
        const trades = status === 'open' ? this.#open() : this.#all()

        return trades.filter(trade => {
            const day = clockOf(trade.exit_at ?? now()).day

            return (
                (isPending ||
                    trade.exit_at === null ||
                    (day >= from && day <= to)) &&
                trade.settlement_pending === isPending &&
                (status === null || trade.status === status) &&
                isOf('connection_account_id', trade.connection_account_id) &&
                isOf('mode', trade.mode) &&
                isOf(
                    'strategy_id',
                    trade.entry_strategy_id,
                    trade.exit_strategy_id,
                ) &&
                isOf(
                    'subscription_id',
                    trade.entry_subscription_id,
                    trade.exit_subscription_id,
                ) &&
                isOf('asset_class', trade.asset_class) &&
                isOf('side', trade.side) &&
                isOf('sentiment', trade.sentiment) &&
                (symbols?.includes(trade.symbol) ?? true)
            )
        })
    }

    /** The positions of now. */
    #open(): MockTrade[] {
        return this.#accounts.flatMap((account, index) =>
            account.broker.trips().map((trip, place) => ({
                ...this.#tradeOf(
                    account,
                    800_000_000 + index * 1_000 + place,
                    trip,
                ),
                status: 'open' as const,
                exit_at: null,
                exit_price: null,
                gross_pnl: null,
                net_pnl: null,
                roi_percent: null,
                duration_seconds: null,
                exit_order_id: null,
                exit_strategy_id: null,
                exit_subscription_id: null,
                exit_leg: null,
            })),
        )
    }

    #all(): MockTrade[] {
        this.#trades ??= this.#accounts
            .flatMap((account, index) => this.#madeIn(account, index))
            .sort((a, b) => String(a.exit_at).localeCompare(String(b.exit_at)))

        return this.#trades
    }

    /** What an account made: a few trades on most days, more of them won than lost. */
    #madeIn(account: StreamedAccount, index: number): MockTrade[] {
        if (account.isNew) {
            return []
        }
        const random = randomOf(index + 1)
        const today = clockOf(now()).day
        const isAlways = ['coinbase', 'kraken'].includes(account.slug)
        const exits: number[] = []
        for (let back = DAYS_BACK; back >= 0; back--) {
            const day = shifted(today, -back)
            const count = Math.floor(random() * 5)
            const isClosed = !isAlways && stockDayOf(Date.parse(day)) === null
            for (let one = 0; one < count; one++) {
                // Between 10 and 16 in New York in winter, and between 11 and 17 in summer.
                const minute = 15 * 60 + random() * 355
                const exit = Date.parse(day) + minute * MINUTE
                if (!isClosed && exit < now()) {
                    exits.push(exit)
                }
            }
        }

        const trades = exits.map((exit, count) =>
            this.#tradeIn(account, (index + 1) * 100_000 + count, {
                random,
                exit,
            }),
        )

        return account.lossToday > 0
            ? [
                  ...trades.filter(
                      one => clockOf(one.exit_at ?? 0).day < today,
                  ),
                  ...this.#lossesIn(account, (index + 1) * 100_000 + 90_000),
              ]
            : trades
    }

    /** A day on which almost everything went wrong, in the hours before now. */
    #lossesIn(account: StreamedAccount, number: number): MockTrade[] {
        const shares = [0.24, 0.15, -0.06, 0.31, 0.12, 0.24]
        const [root = 'AAPL'] = SYMBOLS[account.slug] ?? []
        const { pointValue = '1', contract } = listingOf(root) ?? {}
        const end = now()
        const length = Math.min(end - startOfDay(end), 6 * HOUR) / shares.length
        const price = priceAt(root)
        const quantity =
            contract === undefined ? Math.max(1, Math.round(20_000 / price)) : 2

        return shares.map((share, i) => {
            const exitAt = end - (shares.length - 1 - i) * length - 1_000
            const entryAt = exitAt - length * 0.8
            const entryPrice = priceAt(root, entryAt)
            const lost = account.lossToday * share

            return this.#tradeOf(account, number + i, {
                symbol: contract ?? root,
                side: 'buy',
                quantity,
                entryPrice,
                exitPrice: Number(
                    (entryPrice - lost / quantity / Number(pointValue)).toFixed(
                        2,
                    ),
                ),
                entryAt,
                exitAt,
                entryOrderId: `mock-result-${number + i}-in`,
                exitOrderId: `mock-result-${number + i}-out`,
                fees: 0,
            })
        })
    }

    #tradeIn(
        account: StreamedAccount,
        number: number,
        { random, exit }: { random: () => number; exit: number },
    ): MockTrade {
        const symbols = SYMBOLS[account.slug] ?? ['AAPL']
        // The first ones the most.
        const root =
            symbols[Math.floor(random() ** 1.5 * symbols.length)] ?? 'AAPL'
        const listing = listingOf(root)
        if (listing === undefined) {
            throw new Error(`The mock has no symbol ${root}.`)
        }
        const { assetClass, contract, pointValue } = listing
        const seconds = Math.round(120 + random() ** 2 * 9_000)
        const entry = exit - seconds * 1_000
        const isWon = random() < 0.57
        const order = (way: string) => `mock-result-${number}-${way}`
        const times = {
            entryAt: entry,
            exitAt: exit,
            entryOrderId: order('in'),
            exitOrderId: order('out'),
        }
        if (OPTION_BROKERS.includes(account.slug) && number % 3 === 0) {
            return this.#optionTrade(account, number, { root, isWon, times })
        }
        const from = priceAt(root, entry)
        const to = priceAt(root, exit)
        const isLong = to >= from === isWon
        const quantity =
            assetClass === 'futures'
                ? 1 + Math.floor(random() * (Number(pointValue) > 10 ? 1 : 4))
                : assetClass === 'crypto'
                  ? Number((4_000 / from).toFixed(4))
                  : assetClass === 'forex'
                    ? 10_000
                    : Math.round(12_000 / from)
        const fees =
            assetClass === 'futures'
                ? quantity * 1.04
                : assetClass === 'crypto'
                  ? from * quantity * 0.0002
                  : 0

        return this.#tradeOf(account, number, {
            ...times,
            symbol: contract ?? root,
            side: isLong ? 'buy' : 'sell',
            quantity,
            entryPrice: from,
            exitPrice: to,
            fees,
        })
    }

    /** A call or a put that was bought. Every sixth was worth nothing at its end, and the newest of those still waits for its settlement. */
    #optionTrade(
        account: StreamedAccount,
        number: number,
        {
            root,
            isWon,
            times,
        }: {
            root: string
            isWon: boolean
            times: Pick<
                RoundTrip,
                'entryAt' | 'exitAt' | 'entryOrderId' | 'exitOrderId'
            >
        },
    ): MockTrade {
        const { entryAt, exitAt } = times
        const price = priceAt(root, entryAt)
        const isUp = priceAt(root, exitAt) >= price
        const day = clockOf(exitAt).day
        const friday = shifted(day, (12 - weekdayOf(day)) % 7)
        const strike = Math.round(price / 5) * 5
        const symbol = `${root} ${friday.slice(2).replaceAll('-', '')}${isUp === isWon ? 'C' : 'P'}${strike}`
        const trip: RoundTrip = {
            ...times,
            symbol,
            side: 'buy',
            quantity: 1 + (number % 4),
            entryPrice: priceAt(symbol, entryAt),
            exitPrice: priceAt(symbol, exitAt),
            fees: 0.35 * (1 + (number % 4)),
        }
        if (number % 18 !== 0) {
            return this.#tradeOf(account, number, trip)
        }
        const isPending = exitAt > now() - 10 * 24 * HOUR

        return {
            ...this.#tradeOf(account, number, {
                ...trip,
                exitPrice: 0,
                exitOrderId: null,
            }),
            status: 'expired',
            exit_leg: null,
            settlement_pending: isPending,
            settlement: {
                outcome: isPending ? 'pending' : 'worthless',
                cause: null,
                trade_date: day,
            },
            ...(isPending && {
                exit_price: null,
                gross_pnl: null,
                net_pnl: null,
                roi_percent: null,
            }),
        }
    }

    #tradeOf(
        { id, mode }: StreamedAccount,
        number: number,
        trip: RoundTrip,
    ): MockTrade {
        const { symbol, side, quantity, entryPrice, exitPrice } = trip
        const listing = listingOf(symbol)
        const worth = Number(listing?.pointValue ?? 1)
        const isLong = side === 'buy'
        // A pair that is priced in another currency makes that currency.
        const rate = symbol.startsWith('USD/') ? 1 / exitPrice || 1 : 1
        const gross =
            (exitPrice - entryPrice) *
            quantity *
            worth *
            rate *
            (isLong ? 1 : -1)
        const net = gross - trip.fees
        const cost = entryPrice * quantity * worth * rate
        const at = (ms: number) => new Date(ms).toISOString()
        const leg = (way: string, price: number, ms: number) => ({
            symbol,
            side: way,
            quantity: String(quantity),
            price: String(price),
            filled_at: at(ms),
            multi_leg: false,
        })
        const owner = this.#owners.of(id, listing?.symbol ?? symbol)
        const strategy = owner?.strategy ?? null
        const subscription = owner?.subscription ?? null
        const tradeId = `00000000-0000-4000-c000-${String(number).padStart(12, '0')}`
        const isCrypto = listing?.assetClass === 'crypto'

        return {
            id: tradeId,
            connection_account_id: id,
            mode,
            symbol,
            asset_class: listing?.assetClass ?? 'us_equity',
            side,
            sentiment: isLong ? 'bullish' : 'bearish',
            status: 'closed',
            settlement_pending: false,
            exit_not_found: false,
            quantity: String(quantity),
            entry_at: at(trip.entryAt),
            exit_at: at(trip.exitAt),
            entry_price: String(entryPrice),
            exit_price: String(exitPrice),
            gross_pnl: money(gross),
            net_pnl: money(net),
            roi_percent: ((100 * net) / cost).toFixed(2),
            duration_seconds: String(
                Math.round((trip.exitAt - trip.entryAt) / 1_000),
            ),
            commissions: money(trip.fees),
            fees: '0',
            financing: null,
            quote_currency: isCrypto ? 'USD' : null,
            quote_gross_pnl: null,
            entry_order_id: trip.entryOrderId,
            exit_order_id: trip.exitOrderId,
            entry_strategy_id: strategy,
            exit_strategy_id: strategy,
            entry_subscription_id: subscription,
            exit_subscription_id: subscription,
            entry_leg: leg(side, entryPrice, trip.entryAt),
            exit_leg: leg(isLong ? 'sell' : 'buy', exitPrice, trip.exitAt),
            entry_delivery: null,
            exit_delivery: null,
            settlement: null,
            app_url: `${this.#url}/analytics/trades/${tradeId}`,
        }
    }

    /** Nothing is missing here. */
    #quality(query: URLSearchParams) {
        const asked = query.get('connection_account_id')
        const pendingIn = (account: string) =>
            this.#all().filter(
                one =>
                    one.settlement_pending &&
                    one.connection_account_id === account,
            ).length

        return {
            incomplete_fees_count: 0,
            has_unknown_fees: false,
            zero_fees_unknown: false,
            unpriced_trades_count: 0,
            connections: this.#accounts
                .filter(({ id }) => asked === null || asked === id)
                .map(({ id, mode }) => ({
                    connection_account_id: id,
                    mode,
                    refresh_availability: 'available',
                    broker_support: {
                        not_supported: null,
                        asset_classes: 'Everything the mock trades.',
                        known_gaps: [],
                    },
                    tradovate_refresh: null,
                    pending_settlement_count: pendingIn(id),
                    exit_not_found_count: 0,
                    execution_evidence_hold_count: 0,
                    package_history_hold_count: 0,
                    execution_evidence_read: null,
                    symbols_without_history: [],
                    symbols_awaiting_starting_point: [],
                    positions_without_saved_orders: [],
                    starting_points_to_confirm: [],
                })),
        }
    }
}

const lastOfMonth = (day: string): string => {
    const [year = 0, month = 0] = day.split('-').map(Number)

    return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
}

const isDone = (trade: MockTrade): trade is Done =>
    trade.exit_at !== null && trade.net_pnl !== null

/** Midnight in New York. */
function startOfDay(at: number): number {
    const { day } = clockOf(at)
    let start = at
    while (clockOf(start - 30 * MINUTE).day === day) {
        start -= 30 * MINUTE
    }

    return start
}

/** By the hour in which they were entered, the first hour first. */
const byHour = (trades: Done[]) =>
    grouped(trades, ({ entry_at }) => clockOf(entry_at).hour).sort(
        ([a], [b]) => a - b,
    )

function metricsOf(trades: Done[]) {
    const nets = trades.map(({ net_pnl }) => Number(net_pnl))
    const count = nets.length
    const some = <Value>(value: () => Value): Value | null =>
        count === 0 ? null : value()
    const over = (value: number, by: number) =>
        by === 0 ? null : (value / by).toFixed(4)
    const won = nets.filter(net => net > 0)
    const lost = nets.filter(net => net < 0)
    const net = sum(nets)
    const average = count === 0 ? 0 : net / count
    const spread = (values: number[]) =>
        Math.sqrt(
            sum(values.map(value => (value - average) ** 2)) /
                Math.max(1, values.length - 1),
        )
    const fees = trades.map(({ commissions }) => Number(commissions))
    const sizes = trades.map(({ quantity }) => Number(quantity))
    const times = trades.map(one => Number(one.duration_seconds))
    const symbols = grouped(trades, ({ symbol }) => symbol)
        .map(([symbol, all]) => ({ symbol, net: netOf(all) }))
        .sort((a, b) => b.net - a.net)
    const hours = byHour(trades)
        .map(([hour, all]) => ({ hour, net: netOf(all) }))
        .sort((a, b) => b.net - a.net)
    const { drawdown, seconds } = drawdownOf(trades)
    const winRate = count === 0 ? 0 : won.length / count
    const lossRate = count === 0 ? 0 : lost.length / count
    const averageOf = (values: number[]) =>
        values.length === 0 ? 0 : sum(values) / values.length
    const payoff = averageOf(won) / Math.abs(averageOf(lost) || 1)
    const averages = (values: number[], digits: number) => ({
        avg: some(() => averageOf(values).toFixed(digits)),
        max: some(() => String(Math.max(...values))),
        min: some(() => String(Math.min(...values))),
    })
    const quantity = averages(sizes, 2)
    const duration = averages(times, 0)

    return {
        trade_count: count,
        net_pnl: some(() => money(net)),
        gross_pnl: some(() => money(grossOf(trades))),
        total_fees: some(() => money(sum(fees))),
        avg_fees: some(() => money(averageOf(fees))),
        max_fees: some(() => money(Math.max(...fees))),
        avg_pnl: some(() => money(average)),
        max_pnl: some(() => money(Math.max(...nets))),
        min_pnl: some(() => money(Math.min(...nets))),
        net_pnl_stddev: count < 2 ? null : money(spread(nets)),
        sharpe_ratio: count < 2 ? null : over(average, spread(nets)),
        sortino_ratio: lost.length < 2 ? null : over(average, spread(lost)),
        calmar_ratio: over(net, drawdown),
        max_drawdown: some(() => money(drawdown)),
        max_drawdown_duration_seconds: seconds === 0 ? null : String(seconds),
        max_consecutive_wins: some(() => longest(nets, one => one > 0)),
        max_consecutive_losses: some(() => longest(nets, one => one < 0)),
        win_streak: some(() => latest(nets, one => one > 0)),
        loss_streak: some(() => latest(nets, one => one < 0)),
        avg_quantity: quantity.avg,
        max_quantity: quantity.max,
        min_quantity: quantity.min,
        avg_duration_seconds: duration.avg,
        max_duration_seconds: duration.max,
        min_duration_seconds: duration.min,
        win_count: won.length,
        win_rate: winRate.toFixed(4),
        loss_count: lost.length,
        loss_rate: lossRate.toFixed(4),
        breakeven_count: count - won.length - lost.length,
        breakeven_rate: over(count - won.length - lost.length, count) ?? '0',
        wins_pnl: won.length === 0 ? null : money(sum(won)),
        losses_pnl: lost.length === 0 ? null : money(sum(lost)),
        avg_win: some(() => money(averageOf(won))),
        avg_loss: some(() => money(averageOf(lost))),
        largest_win: won.length === 0 ? null : money(Math.max(...won)),
        largest_loss: lost.length === 0 ? null : money(Math.min(...lost)),
        avg_r_multiple: null,
        expectancy_r: over(average, Math.abs(averageOf(lost))),
        long_count: trades.filter(({ side }) => side === 'buy').length,
        short_count: trades.filter(({ side }) => side === 'sell').length,
        most_profitable_symbol: symbols[0]?.symbol ?? null,
        most_profitable_symbol_pnl: some(() => money(symbols[0]?.net ?? 0)),
        least_profitable_symbol: symbols.at(-1)?.symbol ?? null,
        least_profitable_symbol_pnl: some(() =>
            money(symbols.at(-1)?.net ?? 0),
        ),
        best_trading_hour: hours[0]?.hour ?? null,
        worst_trading_hour: hours.at(-1)?.hour ?? null,
        first_entry_at:
            trades.map(({ entry_at }) => entry_at).toSorted()[0] ?? null,
        last_exit_at: trades.at(-1)?.exit_at ?? null,
        profit_factor: over(sum(won), Math.abs(sum(lost))),
        kelly_criterion:
            lost.length === 0 || won.length === 0
                ? null
                : (winRate - lossRate / payoff).toFixed(4),
        recovery_factor: over(net, drawdown),
        expectancy: some(() => money(average)),
    }
}

/** The largest fall from the highest total, and the longest time below one. */
function drawdownOf(trades: Done[]) {
    let total = 0
    let peak = 0
    let since = 0
    let drawdown = 0
    let seconds = 0
    for (const { net_pnl, exit_at } of trades) {
        const at = Date.parse(exit_at)
        total += Number(net_pnl)
        if (total >= peak) {
            peak = total
            since = at
        } else {
            since ||= at
            drawdown = Math.max(drawdown, peak - total)
            seconds = Math.max(seconds, Math.round((at - since) / 1_000))
        }
    }

    return { drawdown, seconds }
}

function longest(nets: number[], fits: (net: number) => boolean): number {
    let most = 0
    let now = 0
    for (const net of nets) {
        now = fits(net) ? now + 1 : 0
        most = Math.max(most, now)
    }

    return most
}

const latest = (nets: number[], fits: (net: number) => boolean): number =>
    nets.length - 1 - nets.findLastIndex(net => !fits(net))
