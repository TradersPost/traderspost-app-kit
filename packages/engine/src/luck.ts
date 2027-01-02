// How much of a result was luck. The trades are drawn again in another order, or without some of them, many times.
import { clean } from './numbers.ts'
import { Turns } from './turns.ts'
import type { Result } from './types.ts'

const STRIDE = 0x6d2b79f5

/** Numbers from 0 to 1 that look random and are the same for the same seed. `skipped` is how many of them were taken somewhere else. */
export function randomFrom(seed: number, skipped = 0): () => number {
    let state = (seed + Math.imul(skipped, STRIDE)) | 0

    return () => {
        state = (state + STRIDE) | 0
        let mixed = Math.imul(state ^ (state >>> 15), state | 1)
        mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)

        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296
    }
}

export interface LuckOptions {
    /** How often it is done. */
    runs?: number
    seed?: number
    /** `again`: each trade is drawn from all of them, so some come twice and some not at all. `order`: the same trades in another order. */
    draw?: 'again' | 'order'
    /** What part of the trades is missed, from 0 to 1. */
    missed?: number
    /** A fall of so many percent ends it. */
    ruin?: number
}

/** A value that so many percent of the runs were below. */
export type Percentiles = Record<5 | 25 | 50 | 75 | 95, number>

export interface Luck {
    runs: number
    /** What was made, in percent of the capital. */
    net: Percentiles
    /** The deepest fall, in percent. It is measured after each trade. */
    drawdown: Percentiles
    /** How many of the runs lost money, and how many fell as far as `ruin`, from 0 to 1. */
    chanceOfLoss: number
    chanceOfRuin: number
    /** What the account was worth after each trade, in at most 100 steps. */
    paths: ({ trade: number } & Percentiles)[]
}

const MARKS = [5, 25, 50, 75, 95] as const
const STEPS = 100

function percentilesOf(values: Float64Array): Percentiles {
    const sorted = Float64Array.from(values).sort()
    const at = (percent: number) =>
        clean(sorted[Math.round(((sorted.length - 1) * percent) / 100)] ?? 0)

    return Object.fromEntries(
        MARKS.map(mark => [mark, at(mark)]),
    ) as Percentiles
}

/** What each trade did to the account, as a part of what that was worth before. */
function returnsOf({
    trades,
    settings,
}: Pick<Result, 'trades' | 'settings'>): Float64Array {
    let equity = settings.capital

    return Float64Array.from(trades, ({ net }) => {
        const part = equity <= 0 ? 0 : net / equity
        equity += net

        return part
    })
}

/** Some of the runs. What each one came to is at its place. */
export interface Drawn {
    from: number
    nets: Float64Array
    falls: Float64Array
    /** What the account was worth at each of the steps. */
    worths: Float64Array[]
}

/** After how many trades the account is looked at. */
function marksOf(count: number): number[] {
    const every = Math.max(1, Math.ceil(count / STEPS))

    return Array.from({ length: Math.ceil(count / every) }, (_, index) =>
        Math.min(count, (index + 1) * every),
    )
}

/** Draws the runs from one number up to another. They are the same whether all of them are drawn together or in parts. */
export function draw(
    result: Pick<Result, 'trades' | 'settings'>,
    { seed = 1, draw: way = 'again', missed = 0 }: LuckOptions,
    from: number,
    to: number,
): Drawn {
    const returns = returnsOf(result)
    const count = returns.length
    const { capital } = result.settings
    const random = randomFrom(seed, from * count * (missed === 0 ? 1 : 2))
    const marks = marksOf(count)
    const runs = to - from
    const worths = marks.map(() => new Float64Array(runs))
    const nets = new Float64Array(runs)
    const falls = new Float64Array(runs)
    for (let run = 0; run < runs; run += 1) {
        // Only another order changes it.
        const order = way === 'order' ? returns.slice() : returns
        let equity = capital
        let peak = capital
        let deepest = 0
        let step = 0
        let mark = marks[0]
        for (let index = 0; index < count; index += 1) {
            const at =
                way === 'again'
                    ? Math.floor(random() * count)
                    : index + Math.floor(random() * (count - index))
            const one = order[at] ?? 0
            if (way === 'order') {
                order[at] = order[index] ?? 0
            }
            if (missed === 0 || random() >= missed) {
                equity = Math.max(0, equity * (1 + one))
            }
            peak = Math.max(peak, equity)
            deepest = Math.max(deepest, (100 * (peak - equity)) / peak)
            if (index + 1 === mark) {
                const values = worths[step]
                if (values !== undefined) {
                    values[run] = equity
                }
                step += 1
                mark = marks[step]
            }
        }
        nets[run] = (100 * (equity - capital)) / capital
        falls[run] = deepest
    }

    return { from, nets, falls, worths }
}

/** What all of the runs say together. */
export function luckIn(
    parts: Drawn[],
    { trades, settings: { capital } }: Pick<Result, 'trades' | 'settings'>,
    { ruin = 50 }: LuckOptions,
): Luck {
    const inOrder = parts.toSorted((a, b) => a.from - b.from)
    const all = (of: (part: Drawn) => Float64Array): Float64Array => {
        const [first] = inOrder
        if (first !== undefined && inOrder.length === 1) {
            return of(first)
        }

        return Float64Array.from(inOrder.flatMap(part => [...of(part)]))
    }
    const nets = all(part => part.nets)
    const falls = all(part => part.falls)
    const runs = nets.length
    const partOf = (values: Float64Array, isIt: (value: number) => boolean) =>
        values.filter(isIt).length / runs

    return {
        runs,
        net: percentilesOf(nets),
        drawdown: percentilesOf(falls),
        chanceOfLoss: partOf(nets, net => net < 0),
        chanceOfRuin: partOf(falls, fall => fall >= ruin),
        paths: [
            {
                trade: 0,
                5: capital,
                25: capital,
                50: capital,
                75: capital,
                95: capital,
            },
            ...marksOf(trades.length).map((trade, index) => ({
                trade,
                ...percentilesOf(
                    all(({ worths }) => worths[index] ?? new Float64Array()),
                ),
            })),
        ],
    }
}

export const RUNS = 1_000

/** Null without trades. */
export function luckOf(
    result: Pick<Result, 'trades' | 'settings'>,
    options: LuckOptions = {},
): Luck | null {
    return result.trades.length === 0
        ? null
        : luckIn(
              [draw(result, options, 0, options.runs ?? RUNS)],
              result,
              options,
          )
}

/** About how many trades are drawn before the time is looked at. */
const A_TURN = 500_000

/** The same in small pieces, for a page that must not stand still meanwhile. */
export async function luckInPieces(
    result: Pick<Result, 'trades' | 'settings'>,
    { signal, ...options }: LuckOptions & { signal?: AbortSignal } = {},
): Promise<Luck | null> {
    const count = result.trades.length
    const { runs = RUNS } = options
    if (count === 0) {
        return null
    }
    const turns = new Turns()
    const parts: Drawn[] = []
    const size = Math.max(1, Math.floor(A_TURN / count))
    for (let from = 0; from < runs; from += size) {
        parts.push(draw(result, options, from, Math.min(runs, from + size)))
        if (turns.isOver) {
            await turns.next(signal)
        }
    }

    return luckIn(parts, result, options)
}
