// One account and several symbols, each with the same strategy. They share the money, so what one has open is not there for the others.
import { CurveMaker, changed } from './curve.ts'
import { clean, sum } from './numbers.ts'
import { advance, hasOpen, Run, type RunOptions, readFrom } from './run.ts'
import type { Others } from './simulator.ts'
import type { Inputs, InputValue, Strategy } from './strategy.ts'
import { summaryOf } from './summary.ts'
import { Turns } from './turns.ts'
import type { Bar, Instrument, Result, Trade } from './types.ts'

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
    // What each of them adds to the account. It only changes while that one goes on.
    const made = new Float64Array(members.length)
    const invested = new Float64Array(members.length)
    /** Goes up with each change of them. */
    let state = 0
    const tell = (run: Run, index: number) => {
        const { share } = run
        made[index] = share.made
        invested[index] = share.invested
        state += 1
    }
    for (const [
        index,
        { bars, strategy: own, ...member },
    ] of members.entries()) {
        let known = -1
        let all: Others = { made: 0, invested: 0 }
        const others = (): Others => {
            if (known !== state) {
                all = {
                    made: sumWithout(made, index),
                    invested: sumWithout(invested, index),
                }
                known = state
            }

            return all
        }
        const run = new Run(own ?? strategy, { ...options, ...member, others })
        readFrom(run, bars)
        runs.push(run)
    }
    const from = options.from ?? -Infinity
    const curve = new CurveMaker()
    const firsts: number[] = []
    const lasts: number[] = []
    const next = new Uint32Array(members.length)
    const deepest = { money: 0, percent: 0 }
    let peak = runs[0]?.settings.capital ?? 0
    const capital = peak
    let barsOpen = 0
    let mostInvested = 0
    const count = sum(members.map(({ bars }) => bars.length))
    let done = 0
    for (;;) {
        yield done / count
        let time = Infinity
        for (const [index, { bars }] of members.entries()) {
            time = Math.min(time, bars[next[index] ?? 0]?.time ?? Infinity)
        }
        if (time === Infinity) {
            break
        }
        for (const [index, run] of runs.entries()) {
            const at = next[index] ?? 0
            const bar = members[index]?.bars[at]
            if (bar?.time !== time) {
                continue
            }
            advance(run, bar)
            tell(run, index)
            next[index] = at + 1
            done += 1
            if (time >= from) {
                firsts[index] ??= bar.open
            }
            lasts[index] = bar.close
        }
        if (time < from) {
            continue
        }
        const worth = clean(capital + sum(made))
        peak = Math.max(peak, worth)
        deepest.money = Math.max(deepest.money, peak - worth)
        deepest.percent = Math.max(
            deepest.percent,
            (100 * (peak - worth)) / peak,
        )
        mostInvested = Math.max(mostInvested, sum(invested))
        barsOpen += runs.some(hasOpen) ? 1 : 0
        let grown = 0
        for (let index = 0; index < runs.length; index += 1) {
            const last = lasts[index] ?? 1
            grown += last / (firsts[index] ?? last)
        }
        curve.add(time, worth, clean((100 * grown) / members.length))
    }
    if (options.isClosedAtEnd === true) {
        for (const [index, run] of runs.entries()) {
            run.finish()
            tell(run, index)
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
    const whole = curve.take()

    return {
        members: results,
        result: changed(
            first,
            {
                instrument: {
                    ...first.instrument,
                    symbol: results
                        .map(({ instrument }) => instrument.symbol)
                        .join(', '),
                },
                from: whole.times[0] ?? 0,
                to: whole.times.at(-1) ?? 0,
                bars: whole.length,
                trades,
                open,
                fills: all(one => one.fills).sort((a, b) => a.time - b.time),
                refusals: all(one => one.refusals).sort(
                    (a, b) => a.time - b.time,
                ),
                plots: {},
                mostInvested,
                detail:
                    sum(results.map(({ detail }) => detail)) / results.length,
                isBroke: results.some(({ isBroke }) => isBroke),
                summary: summaryOf({
                    capital,
                    trades,
                    open,
                    curve: whole,
                    firstPrice: 100,
                    barsOpen,
                    maxDrawdown: Math.max(
                        deepest.money,
                        ...results.map(({ summary }) => summary.maxDrawdown),
                    ),
                    maxDrawdownPercent: Math.max(
                        deepest.percent,
                        ...results.map(
                            ({ summary }) => summary.maxDrawdownPercent,
                        ),
                    ),
                }),
            },
            whole,
        ),
    }
}

/** The sum of all but one, in their order. */
function sumWithout(values: Float64Array, left: number): number {
    let total = 0
    for (let index = 0; index < values.length; index += 1) {
        if (index !== left) {
            total += values[index] ?? 0
        }
    }

    return total
}
