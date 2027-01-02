// What there is to say about a result, beyond its summary. Everything is worked out from the result alone.
import { type Curve, curveOf } from './curve.ts'
import { clean, sum } from './numbers.ts'
import { daysOf } from './summary.ts'
import type { Result, Trade } from './types.ts'

const DAY = 86_400_000
const YEAR = 365.25 * DAY
/** With fewer days the ups and downs of a year cannot be told. */
const FEWEST_DAYS = 30

/** What is known of some of the trades. Amounts are money, and null is what cannot be told without trades. */
export interface TradeMeasures {
    trades: number
    wins: number
    losses: number
    /** Those that made nothing and lost nothing. */
    even: number
    /** From 0 to 1. */
    winRate: number | null
    net: number
    won: number
    /** Below zero. */
    lost: number
    fees: number
    profitFactor: number | null
    average: number | null
    /** In percent of what was put in. */
    averagePercent: number | null
    averageWin: number | null
    averageLoss: number | null
    /** The average win for each 1 of the average loss. */
    payoff: number | null
    best: number | null
    worst: number | null
    /** What part of everything that was won came from the best trade, from 0 to 1. Near 1 it was luck. */
    bestPart: number | null
    /** How many bars a trade was open. */
    averageBars: number | null
    averageBarsOfWins: number | null
    averageBarsOfLosses: number | null
    mostWinsInARow: number
    mostLossesInARow: number
    /** The most a trade made and lost while it was open, on average. */
    averageHigh: number | null
    averageLow: number | null
    /** What was left at the exit of the most the trades had made, from 0 to 1. */
    kept: number | null
}

/** A time below the highest the account had been. */
export interface Fall {
    from: number
    bottom: number
    /** When it was as high again, or null when it is not yet. */
    to: number | null
    money: number
    percent: number
    days: number
}

export interface Period {
    /** As `2026` or `2026-01`, in UTC. */
    name: string
    net: number
    percent: number
}

export interface Measures {
    all: TradeMeasures
    long: TradeMeasures
    short: TradeMeasures
    /** What it made a year, in percent, as if it went on like this. Null when it was less than 30 days. */
    yearly: number | null
    /** The ups and downs of a day, for a year, in percent. */
    volatility: number | null
    /** The yearly return above what is free of risk, for all of the ups and downs, and only for the downs. */
    sharpe: number | null
    sortino: number | null
    /** The yearly return for the deepest fall. */
    calmar: number | null
    /** What was made for each 1 of the deepest fall. */
    recovery: number | null
    /** The root of the average square of how far below its highest the account was, in percent. */
    ulcer: number
    /** The falls from close to close, the deepest first. */
    falls: Fall[]
    averageFallPercent: number | null
    longestFallDays: number
    /** The most it rose from its lowest, from close to close. */
    mostRise: number
    /** What it would have been to buy at the start with all of the money, and to keep it. */
    held: { net: number; percent: number; maxDrawdownPercent: number }
    /** How much of the ups and downs of the price it went along with, and what it made each year without them, in percent. */
    beta: number | null
    alpha: number | null
    /** Quality of the trades: their average for their spread, times the root of their number, of at most 100. Above 2 is good. */
    sqn: number | null
    /** How likely it is to see trades this good when the strategy is worth nothing, from 0 to 1. After trying many inputs this says too little. */
    luck: number | null
    /** What part of the account would have grown the fastest with these trades, from 0 to 1. Nobody should take that much. */
    kelly: number | null
    tradesAYear: number | null
    months: Period[]
    years: Period[]
}

const average = (values: number[]): number | null =>
    values.length === 0 ? null : clean(sum(values) / values.length)
const ratio = (value: number | null, by: number | null): number | null =>
    value === null || by === null || by === 0 ? null : clean(value / by)
const spreadOf = (values: number[]): number => {
    const mean = sum(values) / values.length

    return Math.sqrt(
        sum(values.map(value => (value - mean) ** 2)) / (values.length - 1),
    )
}

function longestOf(trades: Trade[], isIt: (net: number) => boolean): number {
    let now = 0
    let most = 0
    for (const { net } of trades) {
        now = isIt(net) ? now + 1 : 0
        most = Math.max(most, now)
    }

    return most
}

export function tradeMeasuresOf(
    trades: Trade[],
    pointValue = 1,
): TradeMeasures {
    const wins = trades.filter(({ net }) => net > 0)
    const losses = trades.filter(({ net }) => net < 0)
    const nets = trades.map(({ net }) => net)
    const won = clean(sum(wins.map(({ net }) => net)))
    const lost = clean(sum(losses.map(({ net }) => net)))
    const highest = sum(trades.map(({ best }) => best))
    const barsOf = (some: Trade[]) => average(some.map(({ bars }) => bars))
    const averageWin = ratio(won, wins.length)
    const averageLoss = ratio(lost, losses.length)
    const best = nets.length === 0 ? null : nets.reduce(higher)

    return {
        trades: trades.length,
        wins: wins.length,
        losses: losses.length,
        even: trades.length - wins.length - losses.length,
        winRate: ratio(wins.length, trades.length),
        net: clean(won + lost),
        won,
        lost,
        fees: clean(sum(trades.map(({ fees }) => fees))),
        profitFactor: ratio(won, -lost),
        average: average(nets),
        averagePercent: average(
            trades.map(
                ({ net, quantity, entry }) =>
                    (100 * net) / (quantity * entry.price * pointValue),
            ),
        ),
        averageWin,
        averageLoss,
        payoff: ratio(averageWin, averageLoss === null ? null : -averageLoss),
        best,
        worst: nets.length === 0 ? null : nets.reduce(lower),
        bestPart: best === null ? null : ratio(Math.max(0, best), won),
        averageBars: barsOf(trades),
        averageBarsOfWins: barsOf(wins),
        averageBarsOfLosses: barsOf(losses),
        mostWinsInARow: longestOf(trades, net => net > 0),
        mostLossesInARow: longestOf(trades, net => net < 0),
        averageHigh: average(trades.map(one => one.best)),
        averageLow: average(trades.map(one => one.worst)),
        kept: ratio(sum(trades.map(({ gross }) => gross)), highest),
    }
}

const higher = (a: number, b: number) => Math.max(a, b)
const lower = (a: number, b: number) => Math.min(a, b)

function changesOf(values: number[], first: number): number[] {
    let before = first

    return values.map(value => {
        const change = before <= 0 ? 0 : value / before - 1
        before = value

        return change
    })
}

/** What can be told from one walk over every bar. */
function walkOver({ length, times, equities, prices }: Curve, capital: number) {
    const falls: Fall[] = []
    let peakTime = times[0] ?? 0
    let peak = capital
    let now: Fall | null = null
    let deepest = 0
    let lowest = capital
    let mostRise = 0
    let squares = 0
    let peakPrice = prices[0] ?? 0
    let deepestPrice = 0
    for (let index = 0; index < length; index += 1) {
        const time = times[index] ?? 0
        const equity = equities[index] ?? 0
        const price = prices[index] ?? 0
        if (equity >= peak) {
            if (now !== null) {
                now.to = time
                now.days = (time - now.from) / DAY
                now = null
            }
            peak = equity
            peakTime = time
        } else {
            const money = peak - equity
            if (now === null) {
                now = {
                    from: peakTime,
                    bottom: time,
                    to: null,
                    money: 0,
                    percent: 0,
                    days: 0,
                }
                falls.push(now)
                deepest = 0
            }
            now.days = (time - now.from) / DAY
            if (money > deepest) {
                deepest = clean(money)
                now.money = deepest
                now.percent = clean((100 * money) / peak)
                now.bottom = time
            }
        }
        const below = (100 * (peak - equity)) / peak
        squares += below ** 2
        lowest = Math.min(lowest, equity)
        mostRise = Math.max(mostRise, equity - lowest)
        peakPrice = Math.max(peakPrice, price)
        deepestPrice = Math.max(
            deepestPrice,
            (100 * (peakPrice - price)) / peakPrice,
        )
    }

    return {
        falls: falls.sort((a, b) => b.percent - a.percent),
        mostRise,
        ulcer: length === 0 ? 0 : clean(Math.sqrt(squares / length)),
        deepestPrice,
    }
}

/** What each month or year made, from the last bar of each day. */
function periodsOf(
    { times, equities }: Curve,
    days: number[],
    capital: number,
    length: number,
): Period[] {
    const last = new Map<string, number>()
    let name = ''
    let from = Number.NaN
    let to = Number.NaN
    for (const index of days) {
        const time = times[index] ?? 0
        if (!(time >= from && time < to)) {
            // Another month or year. Writing a date takes long, so it is not done for each day.
            const date = new Date(time)
            const year = date.getUTCFullYear()
            const month = length === 4 ? 0 : date.getUTCMonth()
            name = date.toISOString().slice(0, length)
            from = Date.UTC(year, month)
            to = Date.UTC(year, length === 4 ? 12 : month + 1)
        }
        last.set(name, equities[index] ?? 0)
    }
    let before = capital

    return [...last].map(([name, value]) => {
        const net = value - before
        const period = {
            name,
            net: clean(net),
            percent: before <= 0 ? 0 : clean((100 * net) / before),
        }
        before = value

        return period
    })
}

/** How likely a normal value is above this one. Close enough for more than 30 trades. */
function above(value: number): number {
    const part = 1 / (1 + 0.2316419 * Math.abs(value))
    const tail =
        0.3989423 *
        Math.exp((-value * value) / 2) *
        part *
        (0.3193815 +
            part *
                (-0.3565638 +
                    part * (1.781478 + part * (-1.821256 + part * 1.330274))))

    return value > 0 ? tail : 1 - tail
}

export function measuresOf(
    result: Pick<
        Result,
        'trades' | 'equity' | 'settings' | 'instrument' | 'summary'
    >,
    {
        /** What money makes in a year without a risk, in percent. */
        riskFree = 0,
    }: { riskFree?: number } = {},
): Measures {
    const { trades, settings, instrument, summary } = result
    const curve = curveOf(result)
    const { capital } = settings
    const { pointValue } = instrument
    const measure = (some: Trade[]) => tradeMeasuresOf(some, pointValue)
    const last = curve.equities.at(-1)
    const span = (curve.times.at(-1) ?? 0) - (curve.times[0] ?? 0) + DAY
    const days = daysOf(curve)
    const isLong = days.length >= FEWEST_DAYS
    const aYear = (days.length * YEAR) / span
    const free = riskFree / 100 / aYear
    const changes = changesOf(
        days.map(at => curve.equities[at] ?? 0),
        capital,
    )
    const extra = changes.map(change => change - free)
    const mean = extra.length === 0 ? 0 : sum(extra) / extra.length
    const spread = changes.length < 2 ? 0 : spreadOf(changes)
    const down = Math.sqrt(
        sum(extra.map(change => Math.min(0, change) ** 2)) /
            Math.max(1, extra.length),
    )
    const yearly =
        isLong && last !== undefined
            ? last <= 0
                ? -100
                : clean(100 * ((last / capital) ** (YEAR / span) - 1))
            : null
    const { falls, mostRise, ulcer, deepestPrice } = walkOver(curve, capital)
    // The price of a day against that of the day before.
    const prices = changesOf(
        days.map(at => curve.prices[at] ?? 0),
        curve.prices[days[0] ?? 0] ?? 0,
    )
    const { beta, alpha } =
        isLong && spread > 0
            ? againstThePrice(changes, prices, free, aYear)
            : { beta: null, alpha: null }
    const all = measure(trades)
    const nets = trades.map(({ net }) => net)
    const spreadOfTrades = nets.length < 2 ? 0 : spreadOf(nets)
    const score =
        spreadOfTrades === 0 || all.average === null
            ? null
            : all.average / spreadOfTrades

    return {
        all,
        long: measure(trades.filter(({ side }) => side === 'long')),
        short: measure(trades.filter(({ side }) => side === 'short')),
        yearly,
        volatility: isLong ? clean(100 * spread * Math.sqrt(aYear)) : null,
        sharpe:
            isLong && spread > 0
                ? clean((mean / spread) * Math.sqrt(aYear))
                : null,
        sortino:
            isLong && down > 0 ? clean((mean / down) * Math.sqrt(aYear)) : null,
        calmar: ratio(yearly, summary.maxDrawdownPercent),
        recovery: ratio(summary.net, summary.maxDrawdown),
        ulcer,
        falls,
        averageFallPercent: average(falls.map(({ percent }) => percent)),
        longestFallDays: falls.reduce(
            (most, { days: one }) => Math.max(most, one),
            0,
        ),
        mostRise: clean(mostRise),
        held: heldOf(curve, deepestPrice, capital),
        beta,
        alpha,
        sqn:
            score === null
                ? null
                : clean(score * Math.sqrt(Math.min(100, nets.length))),
        luck:
            score === null || nets.length < FEWEST_DAYS
                ? null
                : clean(above(score * Math.sqrt(nets.length))),
        kelly:
            all.winRate === null || all.payoff === null
                ? null
                : clean(
                      Math.max(0, all.winRate - (1 - all.winRate) / all.payoff),
                  ),
        tradesAYear: isLong ? clean((trades.length * YEAR) / span) : null,
        months: periodsOf(curve, days, capital, 7),
        years: periodsOf(curve, days, capital, 4),
    }
}

function heldOf(
    { prices }: Curve,
    deepest: number,
    capital: number,
): Measures['held'] {
    const first = prices[0] ?? 0
    const last = prices.at(-1) ?? 0
    const percent = first === 0 ? 0 : (100 * (last - first)) / first

    return {
        net: clean((capital * percent) / 100),
        percent: clean(percent),
        maxDrawdownPercent: clean(deepest),
    }
}

function againstThePrice(
    changes: number[],
    prices: number[],
    free: number,
    aYear: number,
): { beta: number | null; alpha: number | null } {
    const mean = sum(changes) / changes.length
    const meanOfPrices = sum(prices) / prices.length
    const together = sum(
        changes.map(
            (change, index) =>
                (change - mean) * ((prices[index] ?? 0) - meanOfPrices),
        ),
    )
    const alone = sum(prices.map(price => (price - meanOfPrices) ** 2))
    if (alone === 0) {
        return { beta: null, alpha: null }
    }
    const beta = together / alone

    return {
        beta: clean(beta),
        alpha: clean(
            100 * aYear * (mean - free - beta * (meanOfPrices - free)),
        ),
    }
}
