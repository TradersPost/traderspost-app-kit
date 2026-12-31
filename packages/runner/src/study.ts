import { Store } from '@traderspost/accounts'
import {
    type Asked,
    backtestTogetherInPieces,
    type Findings,
    inspect,
    type SearchOptions,
    search,
    type Tried,
    type WalkForward,
    walkForward,
} from '@traderspost/engine'
import type { Backtest } from './backtest.ts'

/** What a study is doing. */
export type Looking = 'inputs' | 'forward' | 'mistakes'

type Options = Omit<SearchOptions, 'signal' | 'onTried' | 'run'>

/**
 * Looks for better inputs for a strategy, tries whether they hold on bars they were not found with, and looks for mistakes. It uses the bars, the
 * symbols and the settings of a test. What it found is gone when one of these changes, as it says nothing of the new ones.
 */
export class Study extends Store {
    readonly test: Backtest
    state: 'idle' | 'running' | 'failed' = 'idle'
    looking: Looking | null = null
    /** From 0 to 1. */
    progress = 0
    error: unknown = null
    /** The inputs that were tried, the best first. */
    tried: Tried[] = []
    forward: WalkForward | null = null
    findings: Findings | null = null
    #run = new AbortController()
    #of = ''
    #stopFollowing: () => void

    constructor(test: Backtest) {
        super()
        this.test = test
        this.#of = this.#key()
        this.#stopFollowing = test.onChange(() => {
            const key = this.#key()
            if (key !== this.#of) {
                this.#of = key
                this.#run.abort()
                this.#set({
                    state: 'idle',
                    looking: null,
                    error: null,
                    tried: [],
                    forward: null,
                    findings: null,
                })
            }
        })
    }

    /** Whether there are bars to work with, and nothing else runs. */
    get isReady(): boolean {
        return this.test.state === 'ready' && this.state !== 'running'
    }

    /** Whether it is about several symbols, for which only inputs can be looked for. */
    get isOfSeveral(): boolean {
        return this.test.members.length > 1
    }

    /** Tries many inputs. The others stay as they are in the test. */
    async search(options: Options): Promise<void> {
        const { test, isOfSeveral } = this
        const { members, settings, from } = test
        const { strategy } = test.plan
        await this.#look('inputs', async signal => {
            this.tried = await search(this.#asked(), {
                ...options,
                signal,
                onTried: (_, count, of) => this.#set({ progress: count / of }),
                ...(isOfSeveral && {
                    run: async inputs =>
                        (
                            await backtestTogetherInPieces(
                                strategy,
                                members.map(one => ({ ...one, inputs })),
                                { settings, from, signal },
                            )
                        ).result,
                }),
            })
        })
    }

    /** Finds inputs on some of the bars and tries them on the next ones, again and again. */
    async walk(
        options: Options & {
            windows?: number
            learn?: number
            isAnchored?: boolean
        },
    ): Promise<void> {
        await this.#look('forward', async signal => {
            this.forward = await walkForward(this.#alone(), {
                ...options,
                signal,
                onWindow: (_, count, of) => this.#set({ progress: count / of }),
            })
        })
    }

    /** Looks whether the strategy knows the future, or is another one each time. */
    async inspect(): Promise<void> {
        await this.#look('mistakes', async signal => {
            this.findings = await inspect(this.#alone(), { signal })
        })
    }

    /** Uses inputs that were found for the test. */
    use(inputs: Tried['inputs']): void {
        this.test.change({ inputs: { ...this.test.plan.inputs, ...inputs } })
    }

    stop(): void {
        this.#run.abort()
        this.#set({ state: 'idle', looking: null })
    }

    /** Stops, and no longer follows the test. */
    close(): void {
        this.#run.abort()
        this.#stopFollowing()
    }

    async #look(
        looking: Looking,
        work: (signal: AbortSignal) => Promise<void>,
    ): Promise<void> {
        if (!this.isReady) {
            return
        }
        const run = new AbortController()
        this.#run = run
        this.#set({ state: 'running', looking, progress: 0, error: null })
        try {
            await work(run.signal)
            if (!run.signal.aborted) {
                this.#set({ state: 'idle', looking: null, progress: 1 })
            }
        } catch (error) {
            if (!run.signal.aborted) {
                this.#set({ state: 'failed', looking: null, error })
            }
        }
    }

    #asked(): Asked {
        const { test } = this
        const [first] = test.members
        if (first === undefined) {
            throw new Error('The test has no bars yet.')
        }

        return {
            strategy: test.plan.strategy,
            bars: first.bars,
            instrument: first.instrument,
            settings: test.settings,
            inputs: test.inputs,
            from: test.from,
            ...(first.inside && { inside: first.inside }),
        }
    }

    #alone(): Asked {
        if (this.isOfSeveral) {
            throw new Error('This works with one symbol only.')
        }

        return this.#asked()
    }

    /** What a finding is about: everything but the inputs. */
    #key(): string {
        const { plan, settings } = this.test
        const { strategy, ticker, others = [], timeframe, session } = plan

        return JSON.stringify([
            strategy.name,
            [ticker, ...others].map(one => [one.symbol, one.assetClass]),
            timeframe,
            session,
            plan.from,
            plan.to,
            plan.isFine,
            plan.account?.id,
            settings,
        ])
    }

    #set(
        change: Partial<
            Pick<
                Study,
                | 'state'
                | 'looking'
                | 'progress'
                | 'error'
                | 'tried'
                | 'forward'
                | 'findings'
            >
        >,
    ): void {
        Object.assign(this, change)
        this.changed()
    }
}
