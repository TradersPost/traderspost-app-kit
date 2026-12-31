// One account and several symbols, each with the same strategy. They share the money, so what one has open is not there for the others.
import { clean, sum } from './numbers.ts'
import { Run, type RunOptions, Turns } from './run.ts'
import type { Others } from './simulator.ts'
import type { Inputs, InputValue, Strategy } from './strategy.ts'
import { summaryOf } from './summary.ts'
import type { Bar, EquityPoint, Instrument, Result, Trade } from './types.ts'

export interface Member {
    instrument: Partial<Instrument> & { symbol: string }
    bars: Bar[]
    inputs?: Record<string, InputValue>
    inside?: (bar: Bar) => readonly Bar[]
    /** Left out, it is the one of the portfolio. */
    strategy?: Strategy<Inputs>
}

export interface PortfolioResult {
    /** What each symbol did. Its equity is that of the whole account. */
    members: Result[]
    /** Everything together, the trades in the order they were closed. Its price is what the money would be worth in equal parts of each symbol. */
    result: Result
}

type Options = Omit<RunOptions, 'instrument' | 'inputs' | 'inside'>

/** Runs a strategy on several symbols at the same time, with the money of one account. */
export function backtestTogether(
    strategy: Strategy<Inputs>,
    members: Member[],
    options: Options = {},
): PortfolioResult {
    const steps = together(strategy, members, options)
    for (;;) {
        const { done, value } = steps.next()
        if (done === true) {
            return value
        }
    }
}

/** The same in small pieces, for a page that must not stand still meanwhile. */
export async function backtestTogetherInPieces(
    strategy: Strategy<Inputs>,
    members: Member[],
    {
        onProgress = () => {},
        signal,
        ...options
    }: Options & {
        /** From 0 to 1. */
        onProgress?: (part: number) => void
        signal?: AbortSignal
    } = {},
): Promise<PortfolioResult> {
    const steps = together(strategy, members, options)
    const turns = new Turns()
    for (;;) {
        const { done, value } = steps.next()
        if (done === true) {
            return value
        }
        if (turns.isOver) {
            onProgress(value)
            await turns.next(signal)
        }
    }
}

/** Says after each moment how far it is, from 0 to 1. */
function* together(
    strategy: Strategy<Inputs>,
    members: Member[],
    options: Options,
): Generator<number, PortfolioResult, void> {
    if (members.length === 0) {
        throw new Error('A portfolio needs at least one symbol.')
    }
    const runs: Run[] = []
    for (const [
        index,
        { bars: _, strategy: own, ...member },
    ] of members.entries()) {
        const others = (): Others => {
            let made = 0
            let invested = 0
            for (const [other, run] of runs.entries()) {
                if (other !== index) {
                    made += run.share.made
                    invested += run.share.invested
                }
            }

            return { made, invested }
        }
        runs.push(new Run(own ?? strategy, { ...options, ...member, others }))
    }
    const equity: EquityPoint[] = []
    const firsts: number[] = []
    const lasts: number[] = []
    const next = members.map(() => 0)
    let deepest = { money: 0, percent: 0 }
    let peak = runs[0]?.settings.capital ?? 0
    const capital = peak
    let barsOpen = 0
    let mostInvested = 0
    const count = sum(members.map(({ bars }) => bars.length))
    for (;;) {
        yield sum(next) / count
        const time = members.reduce(
            (soonest, { bars }, index) =>
                Math.min(soonest, bars[next[index] ?? 0]?.time ?? Infinity),
            Infinity,
        )
        if (time === Infinity) {
            break
        }
        for (const [index, { bars }] of members.entries()) {
            const bar = bars[next[index] ?? 0]
            if (bar?.time !== time) {
                continue
            }
            runs[index]?.next(bar)
            next[index] = (next[index] ?? 0) + 1
            if (time >= (options.from ?? -Infinity)) {
                firsts[index] ??= bar.open
            }
            lasts[index] = bar.close
        }
        if (time < (options.from ?? -Infinity)) {
            continue
        }
        const worth = clean(capital + sum(runs.map(({ share }) => share.made)))
        peak = Math.max(peak, worth)
        deepest = {
            money: Math.max(deepest.money, peak - worth),
            percent: Math.max(deepest.percent, (100 * (peak - worth)) / peak),
        }
        mostInvested = Math.max(
            mostInvested,
            sum(runs.map(({ share }) => share.invested)),
        )
        barsOpen += runs.some(({ position }) => position.side !== null) ? 1 : 0
        const grown = members.map(
            (_, index) =>
                (lasts[index] ?? 1) / (firsts[index] ?? lasts[index] ?? 1),
        )
        equity.push({
            time,
            equity: worth,
            price: clean((100 * sum(grown)) / members.length),
        })
    }
    if (options.isClosedAtEnd === true) {
        for (const run of runs) {
            run.finish()
        }
    }
    const results = runs.map(run => run.result())
    const [first] = results
    if (first === undefined) {
        throw new Error('A portfolio needs at least one symbol.')
    }
    const all = <Value>(of: (result: Result) => Value[]) => results.flatMap(of)
    const nameIn = (one: Result) => (trade: Trade) => ({
        ...trade,
        symbol: one.instrument.symbol,
    })
    const trades = all(one => one.trades.map(nameIn(one))).sort(
        (a, b) => (a.exit?.time ?? 0) - (b.exit?.time ?? 0),
    )
    const open = all(one => one.open.map(nameIn(one)))

    return {
        members: results,
        result: {
            ...first,
            instrument: {
                ...first.instrument,
                symbol: results
                    .map(({ instrument }) => instrument.symbol)
                    .join(', '),
            },
            from: equity[0]?.time ?? 0,
            to: equity.at(-1)?.time ?? 0,
            bars: equity.length,
            trades,
            open,
            fills: all(one => one.fills).sort((a, b) => a.time - b.time),
            refusals: all(one => one.refusals).sort((a, b) => a.time - b.time),
            equity,
            plots: {},
            mostInvested,
            detail: sum(results.map(({ detail }) => detail)) / results.length,
            isBroke: results.some(({ isBroke }) => isBroke),
            summary: summaryOf({
                capital,
                trades,
                open,
                equity,
                firstPrice: 100,
                barsOpen,
                maxDrawdown: Math.max(
                    deepest.money,
                    ...results.map(({ summary }) => summary.maxDrawdown),
                ),
                maxDrawdownPercent: Math.max(
                    deepest.percent,
                    ...results.map(({ summary }) => summary.maxDrawdownPercent),
                ),
            }),
        },
    }
}
