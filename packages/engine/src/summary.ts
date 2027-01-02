import type { Curve } from './curve.ts'
import { clean, sum } from './numbers.ts'
import type { Summary, Trade } from './types.ts'

const DAY = 86_400_000
const YEAR = 365.25 * DAY
const FEWEST_DAYS = 30

const average = (values: number[]): number | null =>
    values.length === 0 ? null : clean(sum(values) / values.length)

export function summaryOf({
    capital,
    trades,
    open,
    curve,
    firstPrice,
    barsOpen,
    maxDrawdown,
    maxDrawdownPercent,
}: {
    capital: number
    trades: Trade[]
    open: Trade[]
    curve: Curve
    /** Where the price was at the start. */
    firstPrice: number
    barsOpen: number
    maxDrawdown: number
    maxDrawdownPercent: number
}): Summary {
    const nets = trades.map(({ net }) => net)
    const wins = nets.filter(net => net > 0)
    const losses = nets.filter(net => net < 0)
    const won = clean(sum(wins))
    const lost = clean(sum(losses))
    const net = clean(sum(nets) + sum(open.map(trade => trade.net)))
    const first = firstPrice
    const last = curve.prices.at(-1) ?? 0

    return {
        net,
        netPercent: clean((100 * net) / capital),
        won,
        lost,
        fees: clean(sum([...trades, ...open].map(({ fees }) => fees))),
        trades: trades.length,
        wins: wins.length,
        losses: losses.length,
        winRate: trades.length === 0 ? null : wins.length / trades.length,
        profitFactor: lost === 0 ? null : clean(won / -lost),
        averageTrade: average(nets),
        averageWin: average(wins),
        averageLoss: average(losses),
        bestTrade: nets.length === 0 ? null : nets.reduce(higher),
        worstTrade: nets.length === 0 ? null : nets.reduce(lower),
        maxDrawdown: clean(maxDrawdown),
        maxDrawdownPercent: clean(maxDrawdownPercent),
        priceChangePercent:
            first === 0 ? 0 : clean((100 * (last - first)) / first),
        timeInMarket: curve.length === 0 ? 0 : barsOpen / curve.length,
        sharpe: sharpeOf(capital, curve),
    }
}

const higher = (a: number, b: number) => Math.max(a, b)
const lower = (a: number, b: number) => Math.min(a, b)

/** Where the last bar of each day in UTC is. */
export function daysOf({ times, length }: Curve): number[] {
    const days: number[] = []
    let day = Number.NaN
    let isInOrder = true
    for (let index = 0; index < length; index += 1) {
        const its = Math.floor((times[index] ?? 0) / DAY)
        if (its === day) {
            days[days.length - 1] = index
        } else {
            isInOrder &&= !(its < day)
            days.push(index)
            day = its
        }
    }
    if (isInOrder) {
        return days
    }

    // Points that somebody put together themselves. A day counts where it came first, with what it had last.
    return [
        ...new Map(
            days.map(index => [Math.floor((times[index] ?? 0) / DAY), index]),
        ).values(),
    ]
}

/** From the change of each day that has bars, with as many of them in a year as there were. No interest is taken off. */
function sharpeOf(capital: number, curve: Curve): number | null {
    const days = daysOf(curve)
    if (days.length < FEWEST_DAYS) {
        return null
    }
    let before = capital
    const changes = days.map(at => {
        const value = curve.equities[at] ?? 0
        const change = before <= 0 ? 0 : value / before - 1
        before = value

        return change
    })
    const mean = sum(changes) / changes.length
    const spread = Math.sqrt(
        sum(changes.map(change => (change - mean) ** 2)) / (changes.length - 1),
    )
    const span = (curve.times.at(-1) ?? 0) - (curve.times[0] ?? 0) + DAY

    return spread === 0
        ? null
        : clean((mean / spread) * Math.sqrt((changes.length * YEAR) / span))
}
