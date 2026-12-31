import { clean, sum } from './numbers.ts'
import type { EquityPoint, Summary, Trade } from './types.ts'

const DAY = 86_400_000
const YEAR = 365.25 * DAY
const FEWEST_DAYS = 30

const average = (values: number[]): number | null =>
    values.length === 0 ? null : clean(sum(values) / values.length)

export function summaryOf({
    capital,
    trades,
    open,
    equity,
    firstPrice,
    barsOpen,
    maxDrawdown,
    maxDrawdownPercent,
}: {
    capital: number
    trades: Trade[]
    open: Trade[]
    equity: EquityPoint[]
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
    const last = equity.at(-1)?.price ?? 0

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
        timeInMarket: equity.length === 0 ? 0 : barsOpen / equity.length,
        sharpe: sharpeOf(capital, equity),
    }
}

const higher = (a: number, b: number) => Math.max(a, b)
const lower = (a: number, b: number) => Math.min(a, b)

/** From the change of each day that has bars, with as many of them in a year as there were. No interest is taken off. */
function sharpeOf(capital: number, equity: EquityPoint[]): number | null {
    const days = new Map<number, number>()
    for (const point of equity) {
        days.set(Math.floor(point.time / DAY), point.equity)
    }
    if (days.size < FEWEST_DAYS) {
        return null
    }
    let before = capital
    const changes = [...days.values()].map(value => {
        const change = before <= 0 ? 0 : value / before - 1
        before = value

        return change
    })
    const mean = sum(changes) / changes.length
    const spread = Math.sqrt(
        sum(changes.map(change => (change - mean) ** 2)) / (changes.length - 1),
    )
    const span = (equity.at(-1)?.time ?? 0) - (equity[0]?.time ?? 0) + DAY

    return spread === 0
        ? null
        : clean((mean / spread) * Math.sqrt((changes.length * YEAR) / span))
}
