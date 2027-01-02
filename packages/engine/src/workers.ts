// Runs of strategies on the other cores of the computer. A worker cannot be given a strategy, as that is code: it has its own ones, from the same files, and
// is told only which one to run, with which inputs and on what. The bars go to each worker once.
import { type Curve, curveOf, withCurve } from './curve.ts'
import {
    type Drawn,
    draw,
    type Luck,
    type LuckOptions,
    luckIn,
    RUNS,
} from './luck.ts'
import { type PackedBars, packBars, unpackBars } from './packed.ts'
import { backtestTogether, type Member } from './portfolio.ts'
import { backtest, type RunOptions } from './run.ts'
import { type Goal, type Outcome, scoreFor } from './scores.ts'
import type { Inputs, InputValue, Strategy } from './strategy.ts'
import { insideOf, isFinder } from './time.ts'
import type { Result } from './types.ts'

/** What is the same for all runs of a search. */
export interface Work {
    strategy: Strategy<Inputs>
    members: Member[]
    /** Whether they share the money of one account. One alone does not. */
    isTogether: boolean
    options: Omit<RunOptions, 'instrument' | 'inputs' | 'inside' | 'others'>
}

interface SentWork {
    strategy: string
    members: {
        instrument: Member['instrument']
        inputs: Member['inputs']
        bars: PackedBars
        small: PackedBars | null
    }[]
    isTogether: boolean
    options: Work['options']
}

/** What is asked of a run: its score, or all of it. */
type Wanted = { goal: Goal; fewestTrades: number } | null

type Asked = { id: number } & (
    | { type: 'work'; work: SentWork }
    | {
          type: 'run'
          work: number
          inputs: Record<string, InputValue>
          wanted: Wanted
          /** Only so many of the first bars. */
          most?: number
      }
    | {
          type: 'draw'
          result: Pick<Result, 'trades' | 'settings'>
          options: LuckOptions
          from: number
          to: number
      }
)
type Answer =
    | { id: number; outcome: Outcome }
    | { id: number; result: Result; curve: Curve }
    | { id: number; drawn: Drawn }
    | { id: number; isReady: true }
    | { id: number; error: string }

/** A `Worker` of a browser, or one of `node:worker_threads`. */
export interface AnyWorker {
    postMessage(message: unknown): void
    terminate(): unknown
}
/** The other end, inside of the worker: `self` in a browser, and `parentPort` of `node:worker_threads`. */
export interface WorkerPort {
    postMessage(message: unknown): void
}

/** Calls `listener` with what comes from the other end. Node and browsers have different ways to say that. */
function listen(
    end: object,
    listener: (message: unknown) => void,
    onError: (error: Error) => void = () => {},
): void {
    const other = end as {
        on?: (name: string, listener: (value: unknown) => void) => void
        addEventListener?: (
            name: string,
            listener: (event: { data?: unknown; message?: string }) => void,
        ) => void
    }
    if (other.on !== undefined) {
        other.on('message', listener)
        other.on('error', error =>
            onError(error instanceof Error ? error : new Error(String(error))),
        )
    } else {
        other.addEventListener?.('message', ({ data }) => listener(data))
        other.addEventListener?.('error', ({ message }) =>
            onError(new Error(message ?? 'The worker did not start.')),
        )
    }
}

function resultOf(
    { strategy, members, isTogether, options }: Work,
    inputs: Record<string, InputValue>,
    most = Infinity,
): Result {
    const some = members.map(member => ({
        ...member,
        ...(most < member.bars.length && { bars: member.bars.slice(0, most) }),
        inputs: { ...member.inputs, ...inputs },
    }))
    const [first] = some
    if (isTogether || first === undefined) {
        return backtestTogether(strategy, some, options).result
    }
    const { bars, ...rest } = first

    return backtest(strategy, bars, { ...options, ...rest })
}

/**
 * For the file of a worker: does what `Workers` asks for, with these strategies. Their names have to be different. In Node give it `parentPort` of
 * `node:worker_threads`.
 */
export function work(
    strategies: readonly Strategy[],
    port: WorkerPort = globalThis as unknown as WorkerPort,
): void {
    const works = new Map<number, Work>()
    const answerTo = (asked: Asked): Answer => {
        const { id } = asked
        if (asked.type === 'work') {
            const { strategy: name, members, ...rest } = asked.work
            const strategy = strategies.find(one => one.name === name)
            if (strategy === undefined) {
                throw new Error(`The workers have no strategy "${name}".`)
            }
            // Those of the search before are not needed anymore.
            works.clear()
            works.set(id, {
                ...rest,
                strategy,
                members: members.map(({ bars, small, inputs, instrument }) => {
                    const own = unpackBars(bars)

                    return {
                        instrument,
                        bars: own,
                        ...(inputs && { inputs }),
                        ...(small && {
                            inside: insideOf(own, unpackBars(small)),
                        }),
                    }
                }),
            })

            return { id, isReady: true }
        }
        if (asked.type === 'draw') {
            const { result, options, from, to } = asked

            return { id, drawn: draw(result, options, from, to) }
        }
        const { inputs, wanted, most } = asked
        const one = works.get(asked.work)
        if (one === undefined) {
            throw new Error('The worker has other bars by now.')
        }
        const result = resultOf(one, inputs, most)
        if (wanted !== null) {
            return { id, outcome: outcomeOf(result, wanted) }
        }
        const curve = curveOf(result)
        // Without its points, which would be made for nothing.
        const sent: Result = Object.defineProperties({} as Result, {
            ...Object.getOwnPropertyDescriptors(result),
            equity: {
                value: [],
                enumerable: true,
                configurable: true,
                writable: true,
            },
        })

        return { id, result: sent, curve }
    }
    listen(port, message => {
        const asked = message as Asked
        let answer: Answer
        try {
            answer = answerTo(asked)
        } catch (error) {
            answer = {
                id: asked.id,
                error: error instanceof Error ? error.message : String(error),
            }
        }
        port.postMessage(answer)
    })
}

const outcomeOf = (
    result: Result,
    { goal, fewestTrades }: { goal: Goal; fewestTrades: number },
): Outcome => ({
    summary: result.summary,
    score: result.summary.trades < fewestTrades ? null : scoreFor(goal)(result),
})

/** How many bars all workers together keep at most. A bar takes about 200 bytes. */
const MOST_BARS = 8_000_000
/** How many bars are run here too, to see whether the workers have the same strategy. */
const PROVEN_BARS = 5_000
/** How many runs wait at each worker, so that it has the next one at hand. */
const AHEAD = 2
/** Half of the cores, as the others are slower, or are two names of the same one, and the page and other programs need some too. More were slower. */
const USUAL = Math.min(
    8,
    Math.max(
        1,
        Math.floor(
            ((
                globalThis as {
                    navigator?: { hardwareConcurrency?: number }
                }
            ).navigator?.hardwareConcurrency ?? 4) / 2,
        ),
    ),
)

interface Hand {
    worker: AnyWorker & { ref?: () => void; unref?: () => void }
    /** What it was asked and did not answer yet. */
    waiting: Map<
        number,
        { resolve: (answer: Answer) => void; reject: (error: Error) => void }
    >
    /** The work it has the bars of. */
    work: number | null
    /** Whether it was ended, and answers nothing anymore. */
    isGone: boolean
}

/**
 * Runs strategies in workers, several at a time. They start when they are needed first, and stay for the next search until `close`.
 * Their results are those of a run in the page, to the last digit.
 */
export class Workers {
    #make: () => AnyWorker
    #most: number
    #hands: Hand[] = []
    #id = 0
    /** Until the search that has the workers is over. Each of them has the bars of one search only. */
    #turn: Promise<void> = Promise.resolve()

    constructor(
        /** Makes a worker whose file calls `work`. */
        make: () => AnyWorker,
        /** How many there are at most. Left out, as many as half of the cores, and not more than eight. */
        { count = USUAL }: { count?: number } = {},
    ) {
        this.#make = make
        this.#most = Math.max(1, count)
    }

    /**
     * Gives the bars to the workers. Null when they cannot do it, and it has to run here: they have no such strategy or another one of that name, or the
     * smaller bars come from a function of your own. When another search has them, it waits for that one. Call `end` of what it gives when all is done.
     */
    async prepare(asked: Work): Promise<Crew | null> {
        const before = this.#turn
        const { promise, resolve: end } = Promise.withResolvers<void>()
        this.#turn = before.then(() => promise)
        await before
        // What is wrong shows when it runs here.
        const crew = await this.#crewFor(asked).catch(() => null)
        if (crew === null) {
            end()

            return null
        }

        return { ...crew, end }
    }

    async #crewFor(asked: Work): Promise<Omit<Crew, 'end'> | null> {
        const { strategy, members, options, isTogether } = asked
        const sent: SentWork['members'] = []
        let bars = 0
        for (const { instrument, inputs, inside, ...member } of members) {
            if (
                (inside !== undefined && !isFinder(inside)) ||
                member.strategy !== undefined
            ) {
                return null
            }
            // Only those inside of these bars. The last one would get all that come after it too, which it must not know.
            const small =
                inside === undefined
                    ? null
                    : member.bars.flatMap(bar => inside(bar))
            bars += member.bars.length + (small?.length ?? 0)
            sent.push({
                instrument,
                inputs,
                bars: packBars(member.bars),
                small: small === null ? null : packBars(small),
            })
        }
        const count = Math.min(
            this.#most,
            Math.max(1, Math.floor(MOST_BARS / Math.max(1, bars))),
        )
        this.#id += 1
        const id = this.#id
        const work: SentWork = {
            strategy: strategy.name,
            members: sent,
            isTogether,
            options,
        }
        const handOver = (hand: Hand) =>
            this.#ask(hand, { id, type: 'work', work }).then(() => {
                hand.work = id
            })
        const run = (
            hand: Hand,
            inputs: Record<string, InputValue>,
            wanted: Wanted,
            most?: number,
        ) => {
            this.#id += 1

            return this.#ask(hand, {
                id: this.#id,
                type: 'run',
                work: id,
                inputs,
                wanted,
                ...(most !== undefined && { most }),
            })
        }
        const [alone] = members
        const most =
            PROVEN_BARS +
            Math.max(
                0,
                alone?.bars.findIndex(
                    ({ time }) => time >= (options.from ?? -Infinity),
                ) ?? 0,
            )
        const first = this.#hand(0)
        await handOver(first)
        // A file that was changed since the workers started would give the results of another strategy.
        const proof = resultIn(await run(first, {}, null, most))
        const own = resultOf(asked, {}, most)
        if (
            JSON.stringify([proof.trades, proof.open, proof.summary]) !==
            JSON.stringify([own.trades, own.open, own.summary])
        ) {
            return null
        }
        const ready = [first]
        const busy = new Map<Hand, number>([[first, 0]])
        const arrived: (() => void)[] = []
        /** The others are used from the moment they have the bars. */
        for (let index = 1; index < count; index += 1) {
            const hand = this.#hand(index)
            handOver(hand).then(
                () => {
                    ready.push(hand)
                    busy.set(hand, 0)
                    for (const tell of arrived.splice(0)) {
                        tell()
                    }
                },
                () => {},
            )
        }
        const free = async (): Promise<Hand> => {
            for (;;) {
                const least = ready.reduce((one, other) =>
                    (busy.get(other) ?? 0) < (busy.get(one) ?? 0) ? other : one,
                )
                if ((busy.get(least) ?? 0) < AHEAD) {
                    return least
                }
                await new Promise<void>(resolve => arrived.push(resolve))
            }
        }

        return {
            atOnce: count * AHEAD,
            run: async (inputs, wanted) => {
                const hand = await free()
                busy.set(hand, (busy.get(hand) ?? 0) + 1)
                try {
                    return await run(hand, inputs, wanted)
                } finally {
                    busy.set(hand, (busy.get(hand) ?? 1) - 1)
                    arrived.shift()?.()
                }
            },
        }
    }

    /** The same as `luckOf`. */
    async luck(
        result: Pick<Result, 'trades' | 'settings'>,
        options: LuckOptions = {},
    ): Promise<Luck | null> {
        const { runs = RUNS } = options
        const { trades, settings } = result
        if (trades.length === 0) {
            return null
        }
        const count = Math.min(this.#most, runs)
        const parts = await Promise.all(
            Array.from({ length: count }, async (_, index) => {
                this.#id += 1
                const answer = await this.#ask(this.#hand(index), {
                    id: this.#id,
                    type: 'draw',
                    result: { trades, settings },
                    options,
                    from: Math.floor((runs * index) / count),
                    to: Math.floor((runs * (index + 1)) / count),
                })
                if (!('drawn' in answer)) {
                    throw new Error('The worker answered something else.')
                }

                return answer.drawn
            }),
        )

        return luckIn(parts, result, options)
    }

    /** Ends the workers. They start again when something is asked for. */
    close(): void {
        for (const hand of this.#hands.splice(0)) {
            hand.isGone = true
            hand.worker.terminate()
            for (const { reject } of hand.waiting.values()) {
                reject(new Error('The workers were closed.'))
            }
        }
    }

    #hand(index: number): Hand {
        const known = this.#hands[index]
        if (known !== undefined) {
            return known
        }
        const hand: Hand = {
            worker: this.#make(),
            waiting: new Map(),
            work: null,
            isGone: false,
        }
        listen(
            hand.worker,
            message => {
                const answer = message as Answer
                const asked = hand.waiting.get(answer.id)
                hand.waiting.delete(answer.id)
                if (hand.waiting.size === 0) {
                    // A program may end while they have nothing to do.
                    hand.worker.unref?.()
                }
                if ('error' in answer) {
                    asked?.reject(new Error(answer.error))
                } else {
                    asked?.resolve(answer)
                }
            },
            error => {
                hand.isGone = true
                this.#hands = this.#hands.filter(one => one !== hand)
                for (const { reject } of hand.waiting.values()) {
                    reject(error)
                }
                hand.waiting.clear()
            },
        )
        this.#hands[index] = hand

        return hand
    }

    #ask(hand: Hand, asked: Asked): Promise<Answer> {
        return new Promise((resolve, reject) => {
            if (hand.isGone) {
                reject(new Error('The workers were closed.'))

                return
            }
            hand.waiting.set(asked.id, { resolve, reject })
            hand.worker.ref?.()
            hand.worker.postMessage(asked)
        })
    }
}

/** Workers that have the bars of a search. */
export interface Crew {
    atOnce: number
    run: (inputs: Record<string, InputValue>, wanted: Wanted) => Promise<Answer>
    /** Leaves the workers to the next search. */
    end: () => void
}

export function outcomeIn(answer: Answer): Outcome {
    if (!('outcome' in answer)) {
        throw new Error('The worker answered something else.')
    }

    return answer.outcome
}

export function resultIn(answer: Answer): Result {
    if (!('result' in answer)) {
        throw new Error('The worker answered something else.')
    }

    return withCurve(answer.result, answer.curve)
}
