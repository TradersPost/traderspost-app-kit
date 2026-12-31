// The results in English, and how amounts, times and days are written. An app with words of its own leaves this out.
import type { Account } from '@traderspost/accounts'
import {
    amountText,
    listOf,
    plural,
    profitIn,
    wayOf,
    words,
} from '@traderspost/accounts/text'
import type {
    AnalyticsConnectionQuality,
    AnalyticsDataQuality,
    AnalyticsMetrics,
    AnalyticsTrade,
} from '@traderspost/sdk'
import type { Filters, Range } from './results.ts'

/** Analytics gives its amounts in dollars. */
const CURRENCY = 'USD'
const UNKNOWN = '–'

export const RANGE_NAMES = {
    today: 'Today',
    yesterday: 'Yesterday',
    this_week: 'This week',
    last_week: 'Last week',
    this_month: 'This month',
    last_month: 'Last month',
    last_7_days: 'Last 7 days',
    last_30_days: 'Last 30 days',
    last_60_days: 'Last 60 days',
    last_90_days: 'Last 90 days',
    this_quarter: 'This quarter',
    last_quarter: 'Last quarter',
    this_year: 'This year',
    last_year: 'Last year',
    all_time: 'All time',
} as const

export const GROUP_NAMES = {
    symbol: 'Symbol',
    strategy: 'Strategy',
    connection_account: 'Account',
    asset_class: 'Asset class',
} as const

export const ASSET_CLASS_NAMES = {
    us_equity: 'Stocks',
    option: 'Options',
    index_options: 'Index options',
    futures: 'Futures',
    forex: 'Forex',
    crypto: 'Crypto',
} as const

/** What a trade of no strategy is under. */
export const NO_STRATEGY = 'No strategy'

const numberOf = (value: string | null) =>
    value === null ? null : Number(value)

/** What was made or lost, as +$1,234.50. A dash is one that is not known, which is not zero. */
export const resultText = (amount: string | number | null): string =>
    profitIn(typeof amount === 'string' ? Number(amount) : amount, CURRENCY)

/** Without cents, where there is little room: +$1.2K. */
export function shortResult(amount: number): string {
    const sign = amount < 0 ? '−' : amount > 0 ? '+' : ''
    const size = Math.abs(amount)
    const text = new Intl.NumberFormat('en-US', {
        notation: 'compact',
        // Cents say something only where there is nothing else.
        minimumFractionDigits: size > 0 && size < 1 ? 2 : 0,
        maximumFractionDigits: size < 1 ? 2 : size < 1_000 ? 0 : 1,
    }).format(size)

    return `${sign}$${text}`
}

/** A part of one, as 54.3%. */
export const rateText = (rate: string | null): string =>
    rate === null ? UNKNOWN : `${(100 * Number(rate)).toFixed(1)}%`

/** With next to nothing lost, a ratio is a number of millions that says no more than this. */
const ratioText = (ratio: string | null) =>
    ratio === null
        ? UNKNOWN
        : Number(ratio) > 1_000
          ? 'Over 1,000'
          : Number(ratio).toFixed(2)

/** Seconds as the two largest parts of them: 1h 5m. */
export function durationText(seconds: string | number | null): string {
    if (seconds === null) {
        return UNKNOWN
    }
    let left = Math.round(Number(seconds))
    const parts: string[] = []
    for (const [size, unit] of [
        [86_400, 'd'],
        [3_600, 'h'],
        [60, 'm'],
        [1, 's'],
    ] as const) {
        const count = Math.floor(left / size)
        left -= count * size
        if (count > 0) {
            parts.push(`${count}${unit}`)
        } else if (parts.length > 0) {
            break
        }
    }

    return parts.slice(0, 2).join(' ') || '0s'
}

/** An hour of the day, as 9 AM. */
export const hourText = (hour: number): string =>
    new Intl.DateTimeFormat(undefined, {
        hour: 'numeric',
        timeZone: 'UTC',
    }).format(Date.UTC(2026, 0, 1, hour))

/** The city of a time zone, as New York. */
export const cityOf = (timezone: string): string =>
    (timezone.split('/').at(-1) ?? timezone).replaceAll('_', ' ')

/** A day of TradersPost, as Jan 31. It is the same day wherever the person is. */
export const dayText = (day: string, isLong = false): string =>
    new Intl.DateTimeFormat(undefined, {
        ...(isLong && { weekday: 'long' as const }),
        month: isLong ? 'long' : 'short',
        day: 'numeric',
        timeZone: 'UTC',
    }).format(new Date(`${day}T00:00:00Z`))

/** A month, as January 2026. */
export const monthText = (month: string): string =>
    new Intl.DateTimeFormat(undefined, {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    }).format(new Date(`${month}-01T00:00:00Z`))

/** A period of the line: a day, or an hour as `2026-01-31 14:00:00`. */
export const periodText = (period: string): string =>
    period.length > 10
        ? hourText(Number(period.slice(11, 13)))
        : dayText(period)

export const rangeText = (range: Range): string =>
    typeof range !== 'string'
        ? range.from === range.to
            ? dayText(range.from)
            : `${dayText(range.from)} to ${dayText(range.to)}`
        : range in RANGE_NAMES
          ? RANGE_NAMES[range as keyof typeof RANGE_NAMES]
          : words(range)

/** The filters that are on, each with what takes it off. The range is always there, so it is none of them. */
export function filterTexts(filters: Filters): {
    text: string
    off: Partial<Filters>
}[] {
    const { account, strategy, assetClass, symbol, side } = filters

    return [
        account && { text: account.label, off: { account: null } },
        strategy && { text: strategy.name, off: { strategy: null } },
        assetClass && {
            text: ASSET_CLASS_NAMES[assetClass],
            off: { assetClass: null },
        },
        symbol && { text: symbol, off: { symbol: null } },
        side && {
            text: side === 'buy' ? 'Long' : 'Short',
            off: { side: null },
        },
    ].filter(one => one !== null && one !== '')
}

/** A number with its name, as `Figures` of `@traderspost/react` takes it. */
export interface Metric {
    name: string
    value: string
    way?: string
}

const money = (name: string, amount: string | null): Metric => ({
    name,
    value: resultText(amount),
    way: wayOf(numberOf(amount)),
})
/** What is paid, or how far it fell: without a sign. */
const cost = (name: string, amount: string | null): Metric => ({
    name,
    value: amount === null ? UNKNOWN : resultText(amount).slice(1),
})

/** An average, a rate or the largest of no trades is not known. The API answers zero for some of them. */
function knownOf(metrics: AnalyticsMetrics): AnalyticsMetrics {
    const { tradeCount, winCount, lossCount } = metrics
    const of = <T>(count: number | null, value: T) =>
        count === 0 ? null : value

    return {
        ...metrics,
        winRate: of(tradeCount, metrics.winRate),
        avgPnl: of(tradeCount, metrics.avgPnl),
        expectancy: of(tradeCount, metrics.expectancy),
        avgWin: of(winCount, metrics.avgWin),
        largestWin: of(winCount, metrics.largestWin),
        avgLoss: of(lossCount, metrics.avgLoss),
        largestLoss: of(lossCount, metrics.largestLoss),
    }
}

/** The few numbers to judge by, next to the profit. */
export const mainMetrics = (all: AnalyticsMetrics): Metric[] => {
    const metrics = knownOf(all)

    return [
        { name: 'Win rate', value: rateText(metrics.winRate) },
        { name: 'Profit factor', value: ratioText(metrics.profitFactor) },
        money('Average win', metrics.avgWin),
        money('Average loss', metrics.avgLoss),
        cost('Max drawdown', metrics.maxDrawdown),
        { name: 'Trades', value: amountText(metrics.tradeCount) },
    ]
}

/** Every metric, by what it is about. */
export const allMetrics = (
    all: AnalyticsMetrics,
): { name: string; metrics: Metric[] }[] => {
    const metrics = knownOf(all)

    return [
        {
            name: 'Results',
            metrics: [
                money('Net P&L', metrics.netPnl),
                money('Gross P&L', metrics.grossPnl),
                cost('Fees', metrics.totalFees),
                money('Average trade', metrics.avgPnl),
                money('Expectancy', metrics.expectancy),
                {
                    name: 'Profit factor',
                    value: ratioText(metrics.profitFactor),
                },
                {
                    name: 'Average R',
                    value:
                        metrics.avgRMultiple === null
                            ? UNKNOWN
                            : `${ratioText(metrics.avgRMultiple)}R`,
                },
            ],
        },
        {
            name: 'Wins and losses',
            metrics: [
                {
                    name: 'Won',
                    value: countText(metrics.winCount, metrics.winRate),
                },
                {
                    name: 'Lost',
                    value: countText(metrics.lossCount, metrics.lossRate),
                },
                {
                    name: 'Broke even',
                    value: countText(
                        metrics.breakevenCount,
                        metrics.breakevenRate,
                    ),
                },
                money('Largest win', metrics.largestWin),
                money('Largest loss', metrics.largestLoss),
                {
                    name: 'Most wins in a row',
                    value: amountOrNone(metrics.maxConsecutiveWins),
                },
                {
                    name: 'Most losses in a row',
                    value: amountOrNone(metrics.maxConsecutiveLosses),
                },
            ],
        },
        {
            name: 'Risk',
            metrics: [
                cost('Max drawdown', metrics.maxDrawdown),
                {
                    name: 'Longest drawdown',
                    value: durationText(metrics.maxDrawdownDurationSeconds),
                },
                {
                    name: 'Recovery factor',
                    value: ratioText(metrics.recoveryFactor),
                },
                {
                    name: 'Sharpe ratio, per trade',
                    value: ratioText(metrics.sharpeRatio),
                },
                {
                    name: 'Sortino ratio, per trade',
                    value: ratioText(metrics.sortinoRatio),
                },
                cost('Standard deviation', metrics.netPnlStddev),
            ],
        },
        {
            name: 'How it was traded',
            metrics: [
                { name: 'Long trades', value: amountText(metrics.longCount) },
                { name: 'Short trades', value: amountText(metrics.shortCount) },
                {
                    name: 'Average time in a trade',
                    value: durationText(metrics.avgDurationSeconds),
                },
                {
                    name: 'Longest trade',
                    value: durationText(metrics.maxDurationSeconds),
                },
                {
                    name: 'Best hour',
                    value: hourOrNone(metrics.bestTradingHour),
                },
                {
                    name: 'Worst hour',
                    value: hourOrNone(metrics.worstTradingHour),
                },
                {
                    name: 'Best symbol',
                    value: metrics.mostProfitableSymbol ?? UNKNOWN,
                },
                {
                    name: 'Worst symbol',
                    value: metrics.leastProfitableSymbol ?? UNKNOWN,
                },
            ],
        },
    ]
}

const amountOrNone = (amount: number | null) =>
    amount === null ? UNKNOWN : amountText(amount)
const hourOrNone = (hour: number | null) =>
    hour === null ? UNKNOWN : hourText(hour)
const countText = (count: number | null, rate: string | null) =>
    count === null
        ? UNKNOWN
        : count === 0
          ? '0'
          : `${amountText(count)} (${rateText(rate)})`

/** Why a trade has no result, or empty when it has one. */
export const unknownText = ({
    netPnl,
    settlementPending,
    exitNotFound,
}: AnalyticsTrade): string =>
    netPnl !== null
        ? ''
        : settlementPending
          ? 'Waits for its settlement'
          : exitNotFound
            ? 'Exit not found'
            : 'Open'

/** What a person has to know before they trust the numbers, the most important first. Empty when all is known. */
export function qualityTexts(
    quality: AnalyticsDataQuality,
    accounts: Account[] = [],
): string[] {
    const {
        connections,
        hasUnknownFees,
        zeroFeesUnknown,
        unpricedTradesCount: unpriced,
    } = quality

    return [
        ...(unpriced > 0
            ? [
                  `${plural(unpriced, 'trade')} ${unpriced === 1 ? 'is' : 'are'} left out, as a price is missing.`,
              ]
            : []),
        ...connections.flatMap(connection => {
            const name =
                accounts.find(
                    ({ id, mode }) =>
                        id === connection.connectionAccountId &&
                        mode === connection.mode,
                )?.label ?? 'An account'

            return connectionTexts(connection).map(text => `${name}: ${text}`)
        }),
        ...(hasUnknownFees || zeroFeesUnknown
            ? ['Some fees are not known, so the net P&L can be too high.']
            : []),
    ]
}

function connectionTexts({
    brokerSupport,
    refreshAvailability,
    tradovateRefresh,
    symbolsWithoutHistory,
    symbolsAwaitingStartingPoint,
    startingPointsToConfirm,
    positionsWithoutSavedOrders,
    pendingSettlementCount: pending,
    exitNotFoundCount: lost,
    executionEvidenceHoldCount: held,
    packageHistoryHoldCount: legs,
    executionEvidenceRead,
}: AnalyticsConnectionQuality): string[] {
    if (brokerSupport.notSupported !== null) {
        return [brokerSupport.notSupported]
    }
    const toConfirm = [
        ...symbolsAwaitingStartingPoint,
        ...startingPointsToConfirm,
    ]
    const uncounted = [...symbolsWithoutHistory, ...positionsWithoutSavedOrders]

    return [
        ...brokerSupport.knownGaps,
        ...(tradovateRefresh?.state === 'reading'
            ? ['its history is still being read.']
            : []),
        ...(tradovateRefresh?.state === 'failed'
            ? ['some of its history could not be read.']
            : []),
        ...(executionEvidenceRead === null
            ? []
            : [executionEvidenceRead.reason]),
        ...(REFRESH_TEXTS[refreshAvailability] ?? []),
        ...(toConfirm.length > 0
            ? [
                  `confirm the starting point of ${listOf(toConfirm)} in TradersPost to have all of its trades.`,
              ]
            : []),
        ...(uncounted.length > 0
            ? [`not all trades of ${listOf(uncounted)} are counted.`]
            : []),
        ...(held + legs > 0
            ? [`${plural(held + legs, 'order')} could not be worked out yet.`]
            : []),
        ...(pending > 0
            ? [`${plural(pending, 'expired option')} not settled yet.`]
            : []),
        ...(lost > 0
            ? [`the exit of ${plural(lost, 'expired future')} was not found.`]
            : []),
    ]
}

/** `available` says nothing, and what a broker does not offer is in its known gaps. */
const REFRESH_TEXTS: Partial<Record<string, string[]>> = {
    disconnected: ['connect it again to have its newest trades.'],
    analytics_disabled: ['Analytics is turned off for it.'],
    collection_paused: ['reading its trades is paused.'],
}
