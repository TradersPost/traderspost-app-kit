// How much of a result was luck. The trades are drawn again in another order, or without some of them, many times.
import { clean } from './numbers.ts'
import type { Result } from './types.ts'

/** Numbers from 0 to 1 that look random and are the same for the same seed. */
export function randomFrom(seed: number): () => number {
    let state = seed >>> 0

    return () => {
        state = (state + 0x6d2b79f5) >>> 0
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

function percentilesOf(values: number[]): Percentiles {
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
}: Pick<Result, 'trades' | 'settings'>): number[] {
    let equity = settings.capital

    return trades.map(({ net }) => {
        const part = equity <= 0 ? 0 : net / equity
        equity += net

        return part
    })
}

/** Null without trades. */
export function luckOf(
    result: Pick<Result, 'trades' | 'settings'>,
    {
        runs = 1_000,
        seed = 1,
        draw = 'again',
        missed = 0,
        ruin = 50,
    }: LuckOptions = {},
): Luck | null {
    const returns = returnsOf(result)
    const count = returns.length
    if (count === 0) {
        return null
    }
    const { capital } = result.settings
    const random = randomFrom(seed)
    const every = Math.max(1, Math.ceil(count / STEPS))
    const marks = Array.from({ length: Math.ceil(count / every) }, (_, index) =>
        Math.min(count, (index + 1) * every),
    )
    const worths: number[][] = marks.map(() => [])
    const nets: number[] = []
    const falls: number[] = []
    for (let run = 0; run < runs; run += 1) {
        const order = [...returns]
        let equity = capital
        let peak = capital
        let deepest = 0
        for (let index = 0; index < count; index += 1) {
            const from =
                draw === 'again'
                    ? Math.floor(random() * count)
                    : index + Math.floor(random() * (count - index))
            const one = order[from] ?? 0
            if (draw === 'order') {
                order[from] = order[index] ?? 0
            }
            if (missed === 0 || random() >= missed) {
                equity = Math.max(0, equity * (1 + one))
            }
            peak = Math.max(peak, equity)
            deepest = Math.max(deepest, (100 * (peak - equity)) / peak)
            if ((index + 1) % every === 0 || index === count - 1) {
                worths[Math.floor(index / every)]?.push(equity)
            }
        }
        nets.push((100 * (equity - capital)) / capital)
        falls.push(deepest)
    }
    const partOf = (values: number[], isIt: (value: number) => boolean) =>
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
            ...worths.map((values, index) => ({
                trade: marks[index] ?? count,
                ...percentilesOf(values),
            })),
        ],
    }
}
