// A mock in one of its scenarios: what the customer has in it, and what goes wrong.
import { setTimeout as waiting } from 'node:timers/promises'
import type { MockAccount, StreamedAccount } from './accounts.ts'
import { Api } from './api.ts'
import type { StartStrategy } from './automation.ts'
import type { Rules } from './broker.ts'
import { Limiter } from './limiter.ts'
import { type Market, setMarket } from './market.ts'
import { Problem } from './problem.ts'
import { type Stage, stageOf } from './scenarios.ts'
import { MockStreams, type Streamed } from './stream.ts'
import { World } from './world.ts'

/** What there is when a scenario brings nothing of its own. */
export interface Start {
    accounts: readonly MockAccount[]
    strategies: readonly StartStrategy[] | undefined
    market: Market
}

/** So many calls that only an app that never stops asking meets it. */
const USUAL = { most: 10_000, seconds: 60 }
/** After how many calls the next ones fail, and then work again. */
const IN_A_ROW = 4
/** How many seconds there are between two breaks of the streams. */
const BREAK = 10

export class Scene {
    /** The same list in every scenario, with other accounts in it. */
    readonly accounts: StreamedAccount[] = []
    readonly streams: MockStreams
    #url: string
    #start: Start
    #stage: Stage
    #rules: Rules = {}
    #world: World
    #api: Api
    #limiter = new Limiter()
    #calls = 0
    #ticks = 0

    constructor(url: string, start: Start, scenario: string) {
        this.#url = url
        this.#start = start
        this.#stage = stageOf(scenario)
        this.#world = this.#made()
        this.streams = new MockStreams(this.#streamed())
        this.#api = new Api(this.#world, this.streams)
        this.#meet()
    }

    get stage(): Stage {
        return this.#stage
    }

    get world(): World {
        return this.#world
    }

    get api(): Api {
        return this.#api
    }

    /** Goes on in another scenario. What was done is only gone when one of the two has accounts or a market of its own. */
    play(name: string): void {
        const before = this.#stage
        this.#stage = stageOf(name)
        const isOther = [before, this.#stage].some(
            one => one.people !== undefined || one.market !== undefined,
        )
        if (isOther) {
            this.reset()

            return
        }
        this.#follow()
        this.#world.meet(this.#stage.brokers ?? {})
        this.#meet()
        this.streams.restart()
    }

    /** Starts the scenario over. */
    reset(): void {
        this.#world = this.#made()
        this.#api = new Api(this.#world, this.streams)
        this.#meet()
        this.streams.show(this.#streamed())
    }

    /** What the scenario does to a call before it is answered. Gives the headers for the answer. */
    async pass(): Promise<Record<string, string>> {
        const { conditions = {} } = this.#stage
        const { delay, failures, mostCalls, isUnpaid } = conditions
        if (delay !== undefined) {
            await waiting(delay)
        }
        const headers = this.#limiter.take(
            mostCalls === undefined ? USUAL : { most: mostCalls, seconds: 10 },
        )
        if (isUnpaid) {
            throw new Problem(
                402,
                'billing_required',
                'The plan of this account ended.',
            )
        }
        if (failures === 'all') {
            throw new Problem(
                503,
                'service_unavailable',
                'The API is away for a moment.',
                { headers: { 'Retry-After': '5' } },
            )
        }
        if (
            failures === 'some' &&
            Math.floor(this.#calls++ / IN_A_ROW) % 2 === 1
        ) {
            throw new Problem(
                500,
                'internal_error',
                'Something went wrong. Try again later.',
            )
        }

        return headers
    }

    /** What of the permissions of a token is left. */
    allowed(scopes: readonly string[]): string[] {
        const without = this.#stage.conditions?.without

        return scopes.filter(
            scope => without === undefined || !scope.startsWith(without),
        )
    }

    #made(): World {
        const { people, market, brokers = {} } = this.#stage
        const { accounts, strategies, market: usual } = this.#start
        const at =
            usual.from === undefined
                ? Date.now()
                : new Date(usual.from).getTime()
        setMarket({ ...usual, ...market?.(at) })
        this.#follow()
        const person = people?.() ?? { accounts, strategies }

        return new World({
            url: this.#url,
            rules: this.#rules,
            accounts: this.accounts,
            start: person.accounts,
            strategies: person.strategies,
            brokers,
            streams: () => this.streams,
        })
    }

    /** The brokers look at the rules with every order, so they stay the same object. */
    #follow(): void {
        const { keepsHours = false, fills } = this.#stage.rules ?? {}
        delete this.#rules.fills
        Object.assign(this.#rules, {
            keepsHours,
            ...(fills !== undefined && { fills }),
        })
    }

    #meet(): void {
        this.#calls = 0
        this.#ticks = 0
        this.#limiter.clear()
        this.streams.isOff = this.#stage.conditions?.streams === 'off'
    }

    #streamed(): Streamed {
        const { tick, troubleOf } = this.#world

        return {
            accounts: this.accounts,
            troubleOf,
            tick: () => {
                tick()
                if (this.#stage.conditions?.streams === 'drop') {
                    this.#break()
                }
            },
        }
    }

    /** What can happen to a stream, one after the other. */
    #break(): void {
        const number = ++this.#ticks / BREAK
        if (Number.isInteger(number)) {
            const { streams } = this
            const ways = [
                () => streams.drop(),
                () => streams.interrupt(),
                () => streams.restart(),
            ]
            ways[number % ways.length]?.()
        }
    }
}
