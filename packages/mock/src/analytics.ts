// The results of the last months, as Analytics of TradersPost has them: round trips at the prices of the mock, and what they add up to. The same on every
// start of a day, and none is of an order that was sent here.
import { listingOf, priceAt } from './market.ts'
import type { StreamedAccount } from './stream.ts'

const MINUTE = 60_000
const DAY = 86_400_000
const DAYS_BACK = 200
const TIMEZONE = 'America/New_York'
/** What is traded at each broker. */
const SYMBOLS: Record<string, string[]> = {
    traderspost: ['AAPL', 'NVDA', 'TSLA', 'SPY', 'MSFT', 'AMZN'],
    alpaca: ['AAPL', 'QQQ', 'NVDA', 'TSLA'],
    coinbase: ['BTC-USD', 'ETH-USD', 'SOL-USD'],
    ts: ['SPY', 'QQQ', 'MES', 'AAPL'],
    tradovate: ['MNQ', 'MES', 'ES', 'GC', 'CL'],
}

interface MockTrade {
    id: string
    connection_account_id: string
    mode: string
    symbol: string
    asset_class: string
    side: 'buy' | 'sell'
    status: 'closed'
    quantity: string
    entry_at: string
    exit_at: string
    net_pnl: string
    gross_pnl: string
    entry_strategy_id: string | null
    [field: string]: unknown
}

/** A question that cannot be answered: which field, and why. */
export class WrongFilter extends Error {
    readonly field: string

    constructor(field: string, message: string) {
        super(message)
        this.field = field
    }
}

const newYork = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
})
/** The day and the hour of a moment in New York. */
const clockOf = (at: string | number): { day: string; hour: number } => {
    const [day = '', hour = '0'] = newYork.format(new Date(at)).split(', ')

    return { day, hour: Number(hour) }
}
const shifted = (day: string, by: number): string =>
    new Date(Date.parse(day) + by * DAY).toISOString().slice(0, 10)
const weekdayOf = (day: string) => new Date(day).getUTCDay()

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
const netOf = (trades: MockTrade[]) =>
    sum(trades.map(({ net_pnl }) => Number(net_pnl)))
const grossOf = (trades: MockTrade[]) =>
    sum(trades.map(({ gross_pnl }) => Number(gross_pnl)))
const totalsOf = (trades: MockTrade[]) => ({
    trade_count: trades.length,
    net_pnl: money(netOf(trades)),
    gross_pnl: money(grossOf(trades)),
})
const grouped = <Key>(
    trades: MockTrade[],
    keyOf: (trade: MockTrade) => Key,
): [Key, MockTrade[]][] => [...Map.groupBy(trades, keyOf)]

export class MockAnalytics {
    #accounts: StreamedAccount[]
    #strategy: { id: string; name: string }
    #url: string
    /** The first to close first. Made when they are first asked for. */
    #trades: MockTrade[] | null = null

    constructor(
        accounts: StreamedAccount[],
        strategy: { id: string; name: string },
        url: string,
    ) {
        this.#accounts = accounts
        this.#strategy = strategy
        this.#url = url
    }

    /** One more trade that closed just now. */
    add(account: StreamedAccount): void {
        const trades = this.#all()
        const trade = this.#tradeIn(account, trades.length, {
            random: randomOf(trades.length),
            exit: Date.now(),
        })
        trades.push(trade)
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
            symbol: ({ symbol }: MockTrade) => symbol,
            asset_class: ({ asset_class }: MockTrade) => asset_class,
            strategy: ({ entry_strategy_id }: MockTrade) => entry_strategy_id,
            connection_account: ({ connection_account_id }: MockTrade) =>
                connection_account_id,
        }[by ?? '']
        if (keyOf === undefined) {
            throw new WrongFilter('group_by', 'This is no kind of group.')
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
                        (key === this.#strategy.id ? this.#strategy.name : key),
                    mode: accountOf(key)?.mode ?? null,
                    ...totalsOf(some),
                }))
                .sort((a, b) => Number(b.net_pnl) - Number(a.net_pnl)),
            data_quality: this.#quality(query),
        }
    }

    trades(query: URLSearchParams) {
        const limit = Number(query.get('limit') ?? 100)
        const start = Number(query.get('cursor') ?? 0)
        const net = ({ net_pnl }: MockTrade) => Number(net_pnl)
        const trades = this.#asked(query)
        const sorted = {
            newest: () => trades.reverse(),
            oldest: () => trades,
            highest_pnl: () => trades.sort((a, b) => net(b) - net(a)),
            lowest_pnl: () => trades.sort((a, b) => net(a) - net(b)),
            symbol: () =>
                trades.sort((a, b) => a.symbol.localeCompare(b.symbol)),
        }[query.get('order_by') ?? 'newest']
        if (sorted === undefined) {
            throw new WrongFilter('order_by', 'This is no order for trades.')
        }
        const end = start + limit
        const hasMore = end < trades.length

        return {
            data: sorted().slice(start, end),
            pagination: {
                limit,
                has_more: hasMore,
                next_cursor: hasMore ? String(end) : null,
            },
        }
    }

    /** Undefined when there is no such trade. */
    trade(id: string): MockTrade | undefined {
        return this.#all().find(one => one.id === id)
    }

    /** Those of the filters, the first to close first. */
    #asked(query: URLSearchParams): MockTrade[] {
        const [from, to] = rangeOf(query)
        const symbols = query.get('symbols')?.split(',')
        const isOf = (name: string, value: unknown) =>
            [null, value].includes(query.get(name))
        if (query.has('mode') && !query.has('connection_account_id')) {
            throw new WrongFilter('mode', 'A mode needs an account.')
        }

        return this.#all().filter(trade => {
            const { day } = clockOf(trade.exit_at)

            return (
                day >= from &&
                day <= to &&
                isOf('connection_account_id', trade.connection_account_id) &&
                isOf('mode', trade.mode) &&
                isOf('strategy_id', trade.entry_strategy_id) &&
                isOf('asset_class', trade.asset_class) &&
                isOf('side', trade.side) &&
                isOf('sentiment', trade.sentiment) &&
                isOf('status', trade.status) &&
                (symbols?.includes(trade.symbol) ?? true)
            )
        })
    }

    #all(): MockTrade[] {
        this.#trades ??= this.#accounts
            .flatMap((account, index) => this.#madeIn(account, index))
            .sort((a, b) => a.exit_at.localeCompare(b.exit_at))

        return this.#trades
    }

    /** What an account made: a few trades on most days, more of them won than lost. */
    #madeIn(account: StreamedAccount, index: number): MockTrade[] {
        const random = randomOf(index + 1)
        const today = clockOf(Date.now()).day
        const isAlways = account.slug === 'coinbase'
        const exits: number[] = []
        for (let back = DAYS_BACK; back >= 0; back--) {
            const day = shifted(today, -back)
            const count = Math.floor(random() * 5)
            const isClosed = !isAlways && [0, 6].includes(weekdayOf(day))
            for (let one = 0; one < count; one++) {
                // Between 10 and 16 in New York in winter, and between 11 and 17 in summer.
                const minute = 15 * 60 + random() * 355
                const exit = Date.parse(day) + minute * MINUTE
                if (!isClosed && exit < Date.now()) {
                    exits.push(exit)
                }
            }
        }

        return exits.map((exit, count) =>
            this.#tradeIn(account, (index + 1) * 100_000 + count, {
                random,
                exit,
            }),
        )
    }

    #tradeIn(
        { id, slug, mode }: StreamedAccount,
        number: number,
        { random, exit }: { random: () => number; exit: number },
    ): MockTrade {
        const symbols = SYMBOLS[slug] ?? ['AAPL']
        // The first ones the most.
        const root =
            symbols[Math.floor(random() ** 1.5 * symbols.length)] ?? 'AAPL'
        const listing = listingOf(root)
        if (listing === undefined) {
            throw new Error(`The mock has no symbol ${root}.`)
        }
        const { assetClass, contract, pointValue } = listing
        const symbol = contract ?? root
        const seconds = Math.round(120 + random() ** 2 * 9_000)
        const entry = exit - seconds * 1_000
        const from = priceAt(root, entry)
        const to = priceAt(root, exit)
        const isWon = random() < 0.57
        const isLong = to >= from === isWon
        const quantity =
            assetClass === 'futures'
                ? 1 + Math.floor(random() * (Number(pointValue) > 10 ? 1 : 4))
                : assetClass === 'crypto'
                  ? Number((4_000 / from).toFixed(4))
                  : Math.round(12_000 / from)
        const gross =
            (to - from) * quantity * Number(pointValue) * (isLong ? 1 : -1)
        const commissions =
            assetClass === 'futures'
                ? quantity * 1.04
                : assetClass === 'crypto'
                  ? from * quantity * 0.0002
                  : 0
        const net = gross - commissions
        const cost = from * quantity * Number(pointValue)
        const at = (ms: number) => new Date(ms).toISOString()
        const sides = isLong
            ? (['buy', 'sell'] as const)
            : (['sell', 'buy'] as const)
        const leg = (side: string, price: number, ms: number) => ({
            symbol,
            side,
            quantity: String(quantity),
            price: String(price),
            filled_at: at(ms),
            multi_leg: false,
        })
        const strategy = root === 'AAPL' ? this.#strategy.id : null
        const tradeId = `00000000-0000-4000-c000-${String(number).padStart(12, '0')}`

        return {
            id: tradeId,
            connection_account_id: id,
            mode,
            symbol,
            asset_class: assetClass,
            side: sides[0],
            sentiment: isLong ? 'bullish' : 'bearish',
            status: 'closed',
            settlement_pending: false,
            exit_not_found: false,
            quantity: String(quantity),
            entry_at: at(entry),
            exit_at: at(exit),
            entry_price: String(from),
            exit_price: String(to),
            gross_pnl: money(gross),
            net_pnl: money(net),
            roi_percent: ((100 * net) / cost).toFixed(2),
            duration_seconds: String(seconds),
            commissions: money(commissions),
            fees: '0',
            financing: null,
            quote_currency: assetClass === 'crypto' ? 'USD' : null,
            quote_gross_pnl: null,
            entry_order_id: `mock-result-${number}-in`,
            exit_order_id: `mock-result-${number}-out`,
            entry_strategy_id: strategy,
            exit_strategy_id: strategy,
            entry_subscription_id: null,
            exit_subscription_id: null,
            entry_leg: leg(sides[0], from, entry),
            exit_leg: leg(sides[1], to, exit),
            entry_delivery: null,
            exit_delivery: null,
            settlement: null,
            app_url: `${this.#url}/analytics/trades/${tradeId}`,
        }
    }

    /** Nothing is missing here. */
    #quality(query: URLSearchParams) {
        const asked = query.get('connection_account_id')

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
                    pending_settlement_count: 0,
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

/** The first and the last day of a range by its name, or of the two days that are given. */
function rangeOf(query: URLSearchParams): [from: string, to: string] {
    const today = clockOf(Date.now()).day
    const start = query.get('start_date')
    const end = query.get('end_date')
    if (start !== null || end !== null) {
        return [start ?? '0000-01-01', end ?? today]
    }
    const [year = 0, month = 0] = today.split('-').map(Number)
    const sunday = shifted(today, -weekdayOf(today))
    const firstOf = (months: number) =>
        new Date(Date.UTC(year, month - 1 + months, 1))
            .toISOString()
            .slice(0, 10)
    const quarter = -((month - 1) % 3)
    const ranges: Record<string, [string, string]> = {
        today: [today, today],
        yesterday: [shifted(today, -1), shifted(today, -1)],
        this_week: [sunday, today],
        last_week: [shifted(sunday, -7), shifted(sunday, -1)],
        this_month: [firstOf(0), today],
        last_month: [firstOf(-1), shifted(firstOf(0), -1)],
        this_quarter: [firstOf(quarter), today],
        last_quarter: [firstOf(quarter - 3), shifted(firstOf(quarter), -1)],
        this_year: [`${year}-01-01`, today],
        last_year: [`${year - 1}-01-01`, `${year - 1}-12-31`],
        all_time: ['0000-01-01', today],
        ...Object.fromEntries(
            [7, 30, 60, 90].map(days => [
                `last_${days}_days`,
                [shifted(today, 1 - days), today] as [string, string],
            ]),
        ),
    }
    const range = ranges[query.get('date_range') ?? 'today']
    if (range === undefined) {
        throw new WrongFilter('date_range', 'There is no such range.')
    }

    return range
}

/** By the hour in which they were entered, the first hour first. */
const byHour = (trades: MockTrade[]) =>
    grouped(trades, ({ entry_at }) => clockOf(entry_at).hour).sort(
        ([a], [b]) => a - b,
    )

function metricsOf(trades: MockTrade[]) {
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
function drawdownOf(trades: MockTrade[]) {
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
