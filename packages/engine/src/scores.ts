// What makes one result better than another.
import { type Measures, measuresOf } from './measures.ts'
import type { Result, Summary } from './types.ts'

/** What makes one better than another. */
export type Goal =
    | 'net'
    | 'profitFactor'
    | 'sharpe'
    | 'sortino'
    | 'calmar'
    | 'recovery'
    | 'sqn'
    | 'winRate'
    | 'smallDrawdown'
/** Null is no answer, and comes last. */
export type Score = (result: Result) => number | null

/** What came of one run of a search. */
export interface Outcome {
    summary: Summary
    score: number | null
}

export function scoreFor(goal: Goal | Score): Score {
    if (typeof goal === 'function') {
        return goal
    }
    const of =
        (pick: (measures: Measures) => number | null) => (result: Result) =>
            pick(measuresOf(result))

    return {
        net: ({ summary }: Result) => summary.net,
        // With nothing lost there is no factor, and that is the best there is.
        profitFactor: ({ summary }: Result) =>
            summary.profitFactor ?? (summary.wins > 0 ? Infinity : null),
        winRate: ({ summary }: Result) => summary.winRate,
        smallDrawdown: ({ summary }: Result) => -summary.maxDrawdownPercent,
        sharpe: of(({ sharpe }) => sharpe),
        sortino: of(({ sortino }) => sortino),
        calmar: of(({ calmar }) => calmar),
        recovery: of(({ recovery }) => recovery),
        sqn: of(({ sqn }) => sqn),
    }[goal]
}
