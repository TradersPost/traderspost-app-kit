// Finds good inputs for a strategy, and whether they are good on bars they were not found with.
import { type Curve, changed, curveOf, joinedCurves } from './curve.ts'
import { randomFrom } from './luck.ts'
import { clean, sum } from './numbers.ts'
import { backtestTogetherInPieces, type Member } from './portfolio.ts'
import { backtestInPieces, type RunOptions } from './run.ts'
import { type Goal, type Outcome, type Score, scoreFor } from './scores.ts'
import type { Inputs, InputValue, Strategy } from './strategy.ts'
import { valuesOf } from './strategy.ts'
import { summaryOf } from './summary.ts'
import { Turns } from './turns.ts'
import type { Bar, Result, Summary, Trade } from './types.ts'
import {
    type Crew,
    outcomeIn,
    resultIn,
    type Work,
    type Workers,
} from './workers.ts'

/** The values of an input that are tried. */
export type Values =
    readonly InputValue[] | { from: number; to: number; step: number }
export type Space = Record<string, Values>

export interface Tried {
    inputs: Record<string, InputValue>
    score: number | null
    summary: Summary
    /**
     * The average score of those that differ by one step in one input, or null when none was tried. A good score with bad neighbors was found by
     * chance.
     */
    nearby: number | null
}

export interface SearchOptions {
    space: Space
    goal?: Goal | Score
    /** Leaves out inputs that make no sense together, as a fast average that is slower than the slow one. */
    allows?: (inputs: Record<string, InputValue>) => boolean
    /** One with fewer trades has no score. */
    fewestTrades?: number
    /** `all` tries every one, `random` some of them, `smart` goes on from the best ones it has found. */
    way?: 'all' | 'random' | 'smart'
    /** How many are tried at most. */
    tries?: number
    seed?: number
    /** How many run at the same time. More than 1 only helps when `run` works somewhere else, as in workers. */
    atOnce?: number
    /** Runs one. Left out, it runs here in small pieces. */
    run?: (inputs: Record<string, InputValue>) => Promise<Result>
    /** Runs them on the other cores, all at the same time. What comes out is the same, in the same order. */
    workers?: Workers
    onTried?: (one: Omit<Tried, 'nearby'>, count: number, of: number) => void
    signal?: AbortSignal
}

export type Asked = Omit<RunOptions, 'inputs'> & {
    strategy: Strategy<Inputs>
    bars: Bar[]
    /** Those that stay as they are. */
    inputs?: Record<string, InputValue>
    /** Several symbols that share the account, in place of the one of `bars`. Only for `search`. */
    members?: Member[]
}

const MOST_TRIES = 10_000

const listOf = (values: Values): InputValue[] => {
    if (!('from' in values)) {
        return [...values]
    }
    const { from, to, step } = values
    if (!(step > 0) || !(to >= from)) {
        throw new Error(
            'A range needs a step above zero, and an end after its start.',
        )
    }

    return Array.from(
        { length: Math.floor(clean((to - from) / step)) + 1 },
        (_, index) => clean(from + index * step),
    )
}

/** How many there are in a space, without looking at `allows`. */
export const sizeOf = (space: Space): number =>
    Object.values(space).reduce(
        (count, values) => count * listOf(values).length,
        1,
    )

const better = (a: { score: number | null }, b: { score: number | null }) =>
    (b.score ?? -Infinity) === (a.score ?? -Infinity)
        ? 0
        : (b.score ?? -Infinity) - (a.score ?? -Infinity)

const workOf = ({
    strategy,
    bars,
    inputs,
    instrument,
    inside,
    members,
    ...options
}: Asked): Work => ({
    strategy,
    isTogether: members !== undefined,
    members: members ?? [
        {
            instrument,
            bars,
            ...(inputs && { inputs }),
            ...(inside && { inside }),
        },
    ],
    options,
})

/** Runs one here, in small pieces. */
async function runHere(
    { strategy, bars, members, ...options }: Asked,
    inputs: Record<string, InputValue>,
    signal: AbortSignal | undefined,
): Promise<Result> {
    const own = { ...options, ...(signal && { signal }) }
    if (members === undefined) {
        return backtestInPieces(strategy, bars, { ...own, inputs })
    }
    const { instrument: _, inputs: __, inside: ___, ...rest } = own

    return (
        await backtestTogetherInPieces(
            strategy,
            members.map(one => ({
                ...one,
                inputs: { ...one.inputs, ...inputs },
            })),
            rest,
        )
    ).result
}

/** Tries many inputs on the same bars. Gives them the best first. */
export async function search(
    asked: Asked,
    options: SearchOptions,
): Promise<Tried[]> {
    const { workers, run } = options
    const crew =
        workers === undefined || run !== undefined
            ? null
            : await workers.prepare(workOf(asked))
    try {
        return await searchWith(crew, asked, options)
    } finally {
        crew?.end()
    }
}

async function searchWith(
    crew: Crew | null,
    asked: Asked,
    {
        space,
        goal = 'net',
        allows = () => true,
        fewestTrades = 1,
        way = 'all',
        tries = MOST_TRIES,
        seed = 1,
        atOnce = 1,
        run,
        onTried = () => {},
        signal,
    }: SearchOptions,
): Promise<Tried[]> {
    const { strategy, inputs: fixed = {} } = asked
    const names = Object.keys(space)
    const lists = names.map(name => listOf(space[name] ?? []))
    const total = lists.reduce((count, { length }) => count * length, 1)
    if (total === 0) {
        throw new Error('An input that is tried needs at least one value.')
    }
    if (way === 'all' && total > tries) {
        throw new Error(
            `That are ${total} runs, and ${tries} are the most. Take bigger steps, or another way to search.`,
        )
    }
    const scoreOf = scoreFor(goal)
    const random = randomFrom(seed)
    const turns = new Turns()
    const of = Math.min(total, tries)
    const tried = new Map<string, Omit<Tried, 'nearby'> & { at: number[] }>()
    let count = 0
    signal?.throwIfAborted()
    const outcomeOf = async (
        inputs: Record<string, InputValue>,
    ): Promise<Outcome> => {
        if (crew !== null && typeof goal === 'string') {
            return outcomeIn(await crew.run(inputs, { goal, fewestTrades }))
        }
        const result = await resultWith(crew, inputs)
        const { summary } = result

        return {
            summary,
            score: summary.trades < fewestTrades ? null : scoreOf(result),
        }
    }
    const resultWith = async (
        crew: Crew | null,
        inputs: Record<string, InputValue>,
    ): Promise<Result> =>
        crew !== null
            ? resultIn(await crew.run(inputs, null))
            : run !== undefined
              ? run(inputs)
              : runHere(asked, inputs, signal)
    const seen = new Set<string>()
    const inputsAt = (at: number[]) => ({
        ...fixed,
        ...Object.fromEntries(
            names.map((name, index) => [
                name,
                lists[index]?.[at[index] ?? 0] as InputValue,
            ]),
        ),
    })
    const tryAll = async (places: number[][]) => {
        const waiting = places.entries()
        const found: (Omit<Tried, 'nearby'> & { at: number[] })[] = []
        await Promise.all(
            Array.from({ length: crew?.atOnce ?? atOnce }, async () => {
                for (const [place, at] of waiting) {
                    signal?.throwIfAborted()
                    if (turns.isOver) {
                        await turns.next(signal)
                    }
                    const inputs = inputsAt(at)
                    // One that cannot be is told before anything runs.
                    valuesOf(strategy.inputs, inputs)
                    const { summary, score } = await outcomeOf(inputs)
                    signal?.throwIfAborted()
                    const one = {
                        inputs,
                        summary,
                        score:
                            score === null || Number.isNaN(score)
                                ? null
                                : score,
                    }
                    found[place] = { ...one, at }
                    count += 1
                    onTried(one, count, of)
                }
            }),
        )
        // In the order they were asked for, whichever was done first: of two that are as good the first one wins.
        for (const one of found) {
            tried.set(one.at.join(), one)
        }
    }
    /** Those that are allowed and not tried yet. */
    const fresh = (places: Iterable<number[]>, most = Infinity) => {
        const found: number[][] = []
        for (const at of places) {
            if (found.length >= most) {
                break
            }
            const key = at.join()
            if (!seen.has(key)) {
                seen.add(key)
                if (allows(inputsAt(at))) {
                    found.push(at)
                }
            }
        }

        return found
    }
    const anywhere = function* (count: number) {
        for (let index = 0; index < count; index += 1) {
            yield lists.map(({ length }) => Math.floor(random() * length))
        }
    }

    if (way === 'all') {
        await tryAll(fresh(everywhere(lists.map(({ length }) => length))))
    } else if (way === 'random') {
        await tryAll(fresh(anywhere(of * 20), of))
    } else {
        await searchSmart()
    }

    async function searchSmart(): Promise<void> {
        const group = Math.max(8, Math.min(50, Math.ceil(of / 10)))
        await tryAll(fresh(anywhere(group * 20), group))
        while (tried.size < of) {
            const best = [...tried.values()].sort(better).slice(0, group / 2)
            const pick = () =>
                best[Math.floor(random() ** 2 * best.length)]?.at ?? []
            const children = function* () {
                for (let index = 0; index < group * 20; index += 1) {
                    const [one, other] = [pick(), pick()]
                    yield lists.map(({ length }, input) => {
                        const at =
                            (random() < 0.5 ? one[input] : other[input]) ?? 0
                        // Mostly a neighbor, and now and then anywhere.
                        const luck = random()

                        return luck < 0.1
                            ? Math.floor(random() * length)
                            : luck < 0.5
                              ? Math.max(
                                    0,
                                    Math.min(
                                        length - 1,
                                        at + (random() < 0.5 ? -1 : 1),
                                    ),
                                )
                              : at
                    })
                }
            }
            const next = fresh(children(), Math.min(group, of - tried.size))
            if (next.length === 0) {
                break
            }
            await tryAll(next)
        }
    }

    return [...tried.values()]
        .map(({ at, ...one }) => {
            const around = at.flatMap((place, index) =>
                typeof lists[index]?.[0] === 'number'
                    ? [-1, 1].flatMap(
                          step =>
                              tried.get(at.with(index, place + step).join())
                                  ?.score ?? [],
                      )
                    : [],
            )

            return {
                ...one,
                nearby:
                    around.length === 0
                        ? null
                        : clean(sum(around) / around.length),
            }
        })
        .sort(better)
}

/** Every place of a grid, one after the other. */
function* everywhere(lengths: number[]): Generator<number[]> {
    const [length, ...others] = lengths
    if (length === undefined) {
        yield []

        return
    }
    for (let at = 0; at < length; at += 1) {
        for (const rest of everywhere(others)) {
            yield [at, ...rest]
        }
    }
}

export interface Window {
    /** The bars the inputs were found on, and those they were tried on after that. The end is not in it. */
    learned: { from: number; to: number }
    tested: { from: number; to: number }
    inputs: Record<string, InputValue>
    /** What they made where they were found, and where they were not. */
    before: Summary
    after: Summary
}

export interface WalkForward {
    windows: Window[]
    /** The tests one after the other, as one run with the money of the one before. This is what to believe. */
    result: Result
    /** What the tests made in a day for each 1 that was made in a day where the inputs were found. Below about 0.5 they do not hold. */
    efficiency: number | null
}

/** How many bars before a test the indicators get. */
const WARM_UP = 300

/**
 * Finds inputs on some bars and tries them on the next ones, again and again until the end. No test has seen its bars before, as it is when a
 * strategy really runs.
 */
export async function walkForward(
    asked: Asked,
    {
        windows: count = 5,
        learn = 4,
        isAnchored = false,
        warmUp = WARM_UP,
        onWindow = () => {},
        ...options
    }: Omit<SearchOptions, 'run'> & {
        windows?: number
        /** How much longer the inputs are looked for than they are tried. */
        learn?: number
        /** Whether each one learns from the first bar on, and not only from the last ones. */
        isAnchored?: boolean
        warmUp?: number
        onWindow?: (window: Window, count: number, of: number) => void
    },
): Promise<WalkForward> {
    const { bars, strategy, inputs: fixed, ...run } = asked
    const start = Math.max(
        0,
        bars.findIndex(({ time }) => time >= (run.from ?? -Infinity)),
    )
    const length = Math.floor((bars.length - start) / (learn + count))
    if (length < 1) {
        throw new Error('There are too few bars for so many windows.')
    }
    const windows: Window[] = []
    const tests: Result[] = []
    let { capital } = {
        capital: run.settings?.capital ?? strategy.settings?.capital ?? 100_000,
    }
    const timeAt = (index: number) =>
        bars[index]?.time ?? (bars.at(-1)?.time ?? 0) + 1
    for (let index = 0; index < count; index += 1) {
        const middle = bars.length - (count - index) * length
        const from = isAnchored
            ? start
            : Math.max(start, middle - Math.round(learn * length))
        const end = index === count - 1 ? bars.length : middle + length
        const learnFrom = Math.max(0, from - warmUp)
        const [best] = await search(
            {
                ...run,
                strategy,
                ...(fixed && { inputs: fixed }),
                bars: bars.slice(learnFrom, middle),
                from: timeAt(from),
                isClosedAtEnd: true,
            },
            options,
        )
        if (best === undefined || best.score === null) {
            throw new Error(
                'No inputs made enough trades. Take longer windows, or fewer of them.',
            )
        }
        const test = await backtestInPieces(
            strategy,
            bars.slice(Math.max(0, middle - warmUp), end),
            {
                ...run,
                settings: { ...run.settings, capital },
                inputs: best.inputs,
                from: timeAt(middle),
                isClosedAtEnd: true,
                ...(options.signal && { signal: options.signal }),
            },
        )
        const window = {
            learned: { from: timeAt(from), to: timeAt(middle) },
            tested: { from: timeAt(middle), to: timeAt(end) },
            inputs: best.inputs,
            before: best.summary,
            after: test.summary,
        }
        windows.push(window)
        tests.push(test)
        onWindow(window, index + 1, count)
        capital += test.summary.net
        if (capital <= 0) {
            break
        }
    }
    const aDay = (
        part: 'learned' | 'tested',
        net: 'before' | 'after',
    ): number =>
        sum(windows.map(one => one[net].netPercent)) /
        sum(windows.map(one => one[part].to - one[part].from))
    const found = aDay('learned', 'before')

    return {
        windows,
        result: joined(tests),
        efficiency: found <= 0 ? null : clean(aDay('tested', 'after') / found),
    }
}

/** Results that follow each other as one. */
function joined(results: Result[]): Result {
    const [first] = results
    const last = results.at(-1)
    if (first === undefined || last === undefined) {
        throw new Error('There is nothing to join.')
    }
    const all = <Value>(of: (result: Result) => Value[]): Value[] =>
        results.flatMap(of)
    const curve = joinedCurves(results.map(curveOf))
    const trades = all(one => one.trades)
    const bars = sum(results.map(one => one.bars))
    const part = (of: (result: Result) => number) =>
        bars === 0 ? 0 : sum(results.map(one => of(one) * one.bars)) / bars

    return changed(
        first,
        {
            to: last.to,
            bars,
            trades,
            open: last.open,
            fills: all(one => one.fills),
            refusals: all(one => one.refusals),
            plots: Object.fromEntries(
                Object.keys(first.plots).map(name => [
                    name,
                    all(one => one.plots[name] ?? []),
                ]),
            ),
            mostInvested: Math.max(...results.map(one => one.mostInvested)),
            detail: part(one => one.detail),
            isBroke: last.isBroke,
            summary: joinedSummary({
                capital: first.settings.capital,
                trades,
                open: last.open,
                curve,
                timeInMarket: part(({ summary }) => summary.timeInMarket),
                // Inside of a bar it can have been a little deeper, which each one knows of itself.
                results,
            }),
        },
        curve,
    )
}

function joinedSummary({
    capital,
    trades,
    open,
    curve,
    timeInMarket,
    results,
}: {
    capital: number
    trades: Trade[]
    open: Trade[]
    curve: Curve
    timeInMarket: number
    results: Result[]
}): Summary {
    let peak = capital
    let money = 0
    let percent = 0
    for (const equity of curve.equities) {
        peak = Math.max(peak, equity)
        money = Math.max(money, peak - equity)
        percent = Math.max(percent, (100 * (peak - equity)) / peak)
    }

    return {
        ...summaryOf({
            capital,
            trades,
            open,
            curve,
            firstPrice: curve.prices[0] ?? 0,
            barsOpen: 0,
            maxDrawdown: Math.max(
                money,
                ...results.map(({ summary }) => summary.maxDrawdown),
            ),
            maxDrawdownPercent: Math.max(
                percent,
                ...results.map(({ summary }) => summary.maxDrawdownPercent),
            ),
        }),
        timeInMarket,
    }
}

export interface Findings {
    /** Whether the same bars give the same trades. If not, it uses a clock, the network or something it keeps between runs. */
    isRepeatable: boolean
    /** When it traded differently once it could not see the later bars, or null. It then knows the future, and its result means nothing. */
    seesAhead: number | null
    /** Whether its trades change with more bars before the first day. It then needs more of them to start. */
    needsWarmUp: boolean
}

const sameTrades = (one: Trade[], other: Trade[]): boolean =>
    JSON.stringify(one) === JSON.stringify(other)

/** Looks for the mistakes that make a result too good. It runs the strategy about ten times. */
export async function inspect(
    { strategy, bars, isClosedAtEnd: _, ...options }: Asked,
    { signal, cuts = 6 }: { signal?: AbortSignal; cuts?: number } = {},
): Promise<Findings> {
    const run = async (some: Bar[], from = options.from) =>
        (
            await backtestInPieces(strategy, some, {
                ...options,
                ...(from !== undefined && { from }),
                ...(signal && { signal }),
            })
        ).trades
    const all = await run(bars)
    const isRepeatable = sameTrades(all, await run(bars))
    let seesAhead: number | null = null
    for (let cut = 1; cut <= cuts && seesAhead === null; cut += 1) {
        const end = Math.floor((bars.length * cut) / (cuts + 1))
        const time = bars[end]?.time ?? 0
        const some = await run(bars.slice(0, end))
        const before = all.filter(({ exit }) => (exit?.time ?? 0) < time)
        const odd = some.findIndex(
            (trade, index) =>
                !sameTrades([trade], before.slice(index, index + 1)),
        )
        if (odd !== -1 || some.length !== before.length) {
            seesAhead = (some[odd] ?? before[some.length])?.entry.time ?? time
        }
    }
    // The same days with half of the bars before them, and with all.
    const first = bars.findIndex(
        ({ time }) => time >= (options.from ?? -Infinity),
    )
    const needsWarmUp =
        first > 1 &&
        !sameTrades(
            all.slice(0, 50),
            (await run(bars.slice(Math.floor(first / 2)))).slice(0, 50),
        )

    return {
        isRepeatable,
        seesAhead: isRepeatable ? seesAhead : null,
        needsWarmUp,
    }
}
