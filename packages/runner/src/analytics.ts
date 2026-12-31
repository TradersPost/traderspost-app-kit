// The result of a test as TradersPost Analytics would answer it, so that everything that shows real trades shows these too, and both can be compared.
import {
    type Clock,
    clockIn,
    type Result,
    type Trade,
} from '@traderspost/engine'
import {
    type AnalyticsBreakdown,
    type AnalyticsCalendar,
    AnalyticsCalendarInterval,
    type AnalyticsCumulativePnl,
    AnalyticsCumulativePnlPeriodTypeEnum,
    type AnalyticsDataQuality,
    type AnalyticsMetrics,
    AnalyticsSentiment,
    type AnalyticsSummary,
    type AnalyticsTrade,
    type AnalyticsTradeLeg,
    type AnalyticsTradeList,
    AnalyticsTradeStatus,
    type AssetClass,
    OrderSide,
    TradingMode,
} from '@traderspost/sdk'

/** What is asked for. The names are those of the SDK. */
interface Asked {
    startDate?: string | undefined
    endDate?: string | undefined
    side?: OrderSide | undefined
    limit?: number | undefined
    cursor?: string | undefined
}

/** Nothing is missing in a test. */
const COMPLETE: AnalyticsDataQuality = {
    incompleteFeesCount: 0,
    hasUnknownFees: false,
    zeroFeesUnknown: false,
    unpricedTradesCount: 0,
    connections: [],
}
const PAGE = 100

const sum = (values: number[]): number =>
    values.reduce((total, value) => total + value, 0)
const averageOf = (values: number[]): number => sum(values) / values.length
const money = (value: number): string => value.toFixed(2)
const most = (values: number[]): number =>
    values.reduce((a, b) => Math.max(a, b), -Infinity)
const least = (values: number[]): number =>
    values.reduce((a, b) => Math.min(a, b), Infinity)

/** A trade that is closed, with when that was. */
interface Closed {
    trade: Trade & { exit: NonNullable<Trade['exit']> }
    id: string
    entry: Clock
    exit: Clock
    seconds: number
}

const netOf = (some: Closed[]) => sum(some.map(({ trade }) => trade.net))
const totalsOf = (some: Closed[]) => ({
    tradeCount: some.length,
    netPnl: money(netOf(some)),
    grossPnl: money(sum(some.map(({ trade }) => trade.gross))),
})

export interface TestedOptions {
    assetClass: AssetClass
    /** Whose days and hours these are, as `America/New_York`. */
    timezone: string
}

/** Answers what `Results` of `@traderspost/analytics` asks for, with the closed trades of a test. */
export class TestedAnalytics {
    #trades: Closed[]
    #options: TestedOptions
    #name: string
    #symbol: string
    #pointValue: number

    constructor(
        result: Pick<Result, 'strategy' | 'instrument' | 'trades'>,
        options: TestedOptions,
    ) {
        const clock = clockIn(options.timezone)
        this.#options = options
        this.#name = result.strategy
        this.#symbol = result.instrument.symbol
        this.#pointValue = result.instrument.pointValue
        this.#trades = result.trades.flatMap((trade, index) =>
            trade.exit === null
                ? []
                : [
                      {
                          trade: { ...trade, exit: trade.exit },
                          id: String(index + 1),
                          entry: clock(trade.entry.time),
                          exit: clock(trade.exit.time),
                          seconds: (trade.exit.time - trade.entry.time) / 1000,
                      },
                  ],
        )
    }

    getSummary = async (asked: Asked = {}): Promise<AnalyticsSummary> => {
        const trades = this.#asked(asked)

        return {
            timezone: this.#options.timezone,
            metrics: metricsOf(trades, this.#symbol),
            hourlyPnl: byHour(trades).map(([hour, some]) => ({
                hour,
                netPnl: money(netOf(some)),
            })),
            dataQuality: COMPLETE,
        }
    }

    getCumulativePnl = async (
        asked: Asked = {},
    ): Promise<AnalyticsCumulativePnl> => {
        const isHourly =
            asked.startDate !== undefined && asked.startDate === asked.endDate
        const periodOf = ({ exit: { day, hour } }: Closed) =>
            isHourly ? `${day} ${String(hour).padStart(2, '0')}:00:00` : day
        let total = 0

        return {
            timezone: this.#options.timezone,
            periodType:
                AnalyticsCumulativePnlPeriodTypeEnum[isHourly ? 'Hour' : 'Day'],
            points: [...Map.groupBy(this.#asked(asked), periodOf)].map(
                ([period, some]) => {
                    total += netOf(some)

                    return {
                        period,
                        ...totalsOf(some),
                        cumulativePnl: money(total),
                    }
                },
            ),
            dataQuality: COMPLETE,
        }
    }

    getCalendar = async (asked: Asked = {}): Promise<AnalyticsCalendar> => ({
        interval: AnalyticsCalendarInterval.Day,
        periods: [
            ...Map.groupBy(this.#asked(asked), ({ exit }) => exit.day),
        ].map(([day, some]) => ({
            startDate: day,
            endDate: day,
            ...totalsOf(some),
        })),
        dataQuality: COMPLETE,
    })

    /** All of it is of one strategy, and mostly of one symbol. */
    getBreakdown = async (
        asked: Asked & Pick<AnalyticsBreakdown, 'groupBy'>,
    ): Promise<AnalyticsBreakdown> => {
        const trades = this.#asked(asked)
        const nameOf = ({ trade }: Closed) =>
            ({
                symbol: trade.symbol ?? this.#symbol,
                asset_class: this.#options.assetClass,
                strategy: this.#name,
                connection_account: null,
            })[asked.groupBy]

        return {
            groupBy: asked.groupBy,
            groups: [...Map.groupBy(trades, nameOf)]
                .map(([name, some]) => ({
                    key: name,
                    name,
                    mode: null,
                    ...totalsOf(some),
                }))
                .sort((a, b) => Number(b.netPnl) - Number(a.netPnl)),
            dataQuality: COMPLETE,
        }
    }

    /** The newest first. */
    listTrades = async (asked: Asked = {}): Promise<AnalyticsTradeList> => {
        const { limit = PAGE, cursor = '0' } = asked
        const trades = this.#asked(asked).reverse()
        const start = Number(cursor)
        const end = start + limit
        const hasMore = end < trades.length

        return {
            data: trades.slice(start, end).map(this.#tradeOf),
            pagination: {
                limit,
                hasMore,
                nextCursor: hasMore ? String(end) : null,
            },
        }
    }

    getTrade = async ({ id }: { id: string }): Promise<AnalyticsTrade> => {
        const found = this.#trades.find(one => one.id === id)
        if (found === undefined) {
            throw new Error(`The test has no trade ${id}.`)
        }

        return this.#tradeOf(found)
    }

    #asked({ startDate = '', endDate = '9999', side }: Asked): Closed[] {
        return this.#trades.filter(
            ({ trade, exit: { day } }) =>
                day >= startDate &&
                day <= endDate &&
                (side === undefined || side === sideOf(trade)),
        )
    }

    #tradeOf = ({ trade, id, seconds }: Closed): AnalyticsTrade => {
        const {
            symbol = this.#symbol,
            entry,
            exit,
            quantity,
            gross,
            net,
            fees,
        } = trade
        const side = sideOf(trade)
        const other = side === OrderSide.Buy ? OrderSide.Sell : OrderSide.Buy
        const leg = (
            of: OrderSide,
            { price, time }: { price: number; time: number },
        ): AnalyticsTradeLeg => ({
            symbol,
            side: of,
            quantity: String(quantity),
            price: String(price),
            filledAt: new Date(time),
            multiLeg: false,
        })
        const cost = entry.price * quantity * this.#pointValue

        return {
            id,
            connectionAccountId: '',
            mode: TradingMode.Paper,
            symbol,
            assetClass: this.#options.assetClass,
            side,
            sentiment:
                side === OrderSide.Buy
                    ? AnalyticsSentiment.Bullish
                    : AnalyticsSentiment.Bearish,
            status: AnalyticsTradeStatus.Closed,
            settlementPending: false,
            exitNotFound: false,
            quantity: String(quantity),
            entryAt: new Date(entry.time),
            exitAt: new Date(exit.time),
            entryPrice: String(entry.price),
            exitPrice: String(exit.price),
            grossPnl: money(gross),
            netPnl: money(net),
            roiPercent: cost === 0 ? null : ((100 * net) / cost).toFixed(2),
            durationSeconds: String(seconds),
            commissions: money(fees),
            fees: '0',
            financing: null,
            quoteCurrency: null,
            quoteGrossPnl: null,
            entryOrderId: entry.id,
            exitOrderId: exit.id,
            entryStrategyId: null,
            exitStrategyId: null,
            entrySubscriptionId: null,
            exitSubscriptionId: null,
            entryLeg: leg(side, entry),
            exitLeg: leg(other, exit),
            entryDelivery: null,
            exitDelivery: null,
            settlement: null,
            // A test has no page there.
            appUrl: '',
        }
    }
}

const sideOf = ({ side }: Trade): OrderSide =>
    side === 'long' ? OrderSide.Buy : OrderSide.Sell

/** By the hour in which they were entered, the first hour first. */
const byHour = (trades: Closed[]) =>
    [...Map.groupBy(trades, ({ entry }) => entry.hour)].sort(
        ([a], [b]) => a - b,
    )

function metricsOf(trades: Closed[], symbol: string): AnalyticsMetrics {
    const nets = trades.map(({ trade }) => trade.net)
    const count = nets.length
    const some = <Value>(value: () => Value): Value | null =>
        count === 0 ? null : value()
    const of = (values: number[], tell: (all: number[]) => string) =>
        values.length === 0 ? null : tell(values)
    const over = (value: number, by: number) =>
        by === 0 ? null : (value / by).toFixed(4)
    const won = nets.filter(net => net > 0)
    const lost = nets.filter(net => net < 0)
    const even = count - won.length - lost.length
    const net = sum(nets)
    const average = count === 0 ? 0 : net / count
    const spread = (values: number[]) =>
        Math.sqrt(
            sum(values.map(value => (value - average) ** 2)) /
                Math.max(1, values.length - 1),
        )
    const fees = trades.map(({ trade }) => trade.fees)
    const sizes = trades.map(({ trade }) => trade.quantity)
    const times = trades.map(({ seconds }) => seconds)
    const hours = byHour(trades)
        .map(([hour, all]) => ({ hour, net: netOf(all) }))
        .sort((a, b) => b.net - a.net)
    const { drawdown, seconds } = drawdownOf(trades)
    const averageLoss = lost.length === 0 ? 0 : -averageOf(lost)
    const symbols = [
        ...Map.groupBy(trades, ({ trade }) => trade.symbol ?? symbol),
    ]
        .map(([name, all]) => ({ name, net: netOf(all) }))
        .sort((a, b) => b.net - a.net)
    const winRate = count === 0 ? 0 : won.length / count

    return {
        tradeCount: count,
        netPnl: some(() => money(net)),
        grossPnl: some(() => money(sum(trades.map(one => one.trade.gross)))),
        totalFees: some(() => money(sum(fees))),
        avgFees: some(() => money(averageOf(fees))),
        maxFees: some(() => money(most(fees))),
        avgPnl: some(() => money(average)),
        maxPnl: some(() => money(most(nets))),
        minPnl: some(() => money(least(nets))),
        netPnlStddev: count < 2 ? null : money(spread(nets)),
        sharpeRatio: count < 2 ? null : over(average, spread(nets)),
        sortinoRatio: lost.length < 2 ? null : over(average, spread(lost)),
        calmarRatio: over(net, drawdown),
        maxDrawdown: some(() => money(drawdown)),
        maxDrawdownDurationSeconds: seconds === 0 ? null : String(seconds),
        maxConsecutiveWins: some(() => longest(nets, one => one > 0)),
        maxConsecutiveLosses: some(() => longest(nets, one => one < 0)),
        winStreak: some(() => latest(nets, one => one > 0)),
        lossStreak: some(() => latest(nets, one => one < 0)),
        avgQuantity: some(() => averageOf(sizes).toFixed(2)),
        maxQuantity: some(() => String(most(sizes))),
        minQuantity: some(() => String(least(sizes))),
        avgDurationSeconds: some(() => averageOf(times).toFixed(0)),
        maxDurationSeconds: some(() => String(most(times))),
        minDurationSeconds: some(() => String(least(times))),
        winCount: won.length,
        winRate: some(() => winRate.toFixed(4)),
        lossCount: lost.length,
        lossRate: over(lost.length, count),
        breakevenCount: even,
        breakevenRate: over(even, count),
        winsPnl: of(won, all => money(sum(all))),
        lossesPnl: of(lost, all => money(sum(all))),
        avgWin: of(won, all => money(averageOf(all))),
        avgLoss: of(lost, all => money(averageOf(all))),
        largestWin: of(won, all => money(most(all))),
        largestLoss: of(lost, all => money(least(all))),
        avgRMultiple: null,
        expectancyR: over(average, averageLoss),
        longCount: trades.filter(({ trade }) => trade.side === 'long').length,
        shortCount: trades.filter(({ trade }) => trade.side === 'short').length,
        mostProfitableSymbol: symbols[0]?.name ?? null,
        mostProfitableSymbolPnl: of(
            symbols.slice(0, 1).map(one => one.net),
            ([first = 0]) => money(first),
        ),
        leastProfitableSymbol: symbols.at(-1)?.name ?? null,
        leastProfitableSymbolPnl: of(
            symbols.slice(-1).map(one => one.net),
            ([last = 0]) => money(last),
        ),
        bestTradingHour: hours[0]?.hour ?? null,
        worstTradingHour: hours.at(-1)?.hour ?? null,
        firstEntryAt: some(
            () => new Date(least(trades.map(one => one.trade.entry.time))),
        ),
        lastExitAt: some(
            () => new Date(most(trades.map(one => one.trade.exit.time))),
        ),
        profitFactor: over(sum(won), -sum(lost)),
        kellyCriterion:
            won.length === 0 || lost.length === 0
                ? null
                : (
                      winRate -
                      lost.length / count / (averageOf(won) / averageLoss)
                  ).toFixed(4),
        recoveryFactor: over(net, drawdown),
        expectancy: some(() => money(average)),
    }
}

/** The largest fall from the highest total, and the longest time below one. */
function drawdownOf(trades: Closed[]) {
    let total = 0
    let peak = 0
    let since: number | undefined
    let drawdown = 0
    let seconds = 0
    for (const { trade } of trades) {
        const at = trade.exit.time
        total += trade.net
        if (total >= peak) {
            peak = total
            since = at
        } else {
            since ??= at
            drawdown = Math.max(drawdown, peak - total)
            seconds = Math.max(seconds, Math.round((at - since) / 1000))
        }
    }

    return { drawdown, seconds }
}

function longest(nets: number[], fits: (net: number) => boolean): number {
    let record = 0
    let now = 0
    for (const net of nets) {
        now = fits(net) ? now + 1 : 0
        record = Math.max(record, now)
    }

    return record
}

const latest = (nets: number[], fits: (net: number) => boolean): number =>
    nets.length - 1 - nets.findLastIndex(net => !fits(net))
