// What the mock can be like: who the customer is, how the market and the brokers are, and what goes wrong. An app can be tried in each of them.
import type { MockAccount } from './accounts.ts'
import type { StartStrategy } from './automation.ts'
import type { Rules } from './broker.ts'
import { dayOf, inNewYork, newYorkDay, stockDayOf } from './hours.ts'
import type { Market } from './market.ts'
import { crowd, everything, losers } from './people.ts'
import type { AtBrokers } from './world.ts'

/** What goes wrong with the calls. */
export interface Conditions {
    /** How long every answer takes, in milliseconds. */
    delay?: number
    /** `some` is four calls that fail after every four that work, as an app asks again by itself. `all` is an API that is away. */
    failures?: 'some' | 'all'
    /** How many calls there can be in ten seconds. */
    mostCalls?: number
    /** What no token may do, as the start of a scope. */
    without?: string
    /** The sign-in is over. A new one works. */
    isSignedOut?: boolean
    /** The plan is over. */
    isUnpaid?: boolean
    /** The streams are away, or break off all the time. */
    streams?: 'off' | 'drop'
}

export interface Scenario {
    name: string
    title: string
    /** One sentence for whoever picks one. */
    description: string
}

/** All of a scenario. What is left out is as the mock was started. */
export interface Stage extends Scenario {
    /** Who the customer is, made when the market is as the scenario has it. */
    people?: () => {
        accounts: MockAccount[]
        strategies?: StartStrategy[]
    }
    /** The market, from the moment that it would be there otherwise. */
    market?: (at: number) => Market
    rules?: Rules
    brokers?: AtBrokers
    conditions?: Conditions
}

const DAY = 86_400_000

/** That moment when the stock market is open then, or else the last one at half past ten. */
function inSession(at: number): number {
    const today = newYorkDay(at)
    const hours = stockDayOf(today)?.core
    if (hours && at >= hours.open + 3_600_000 && at < hours.close) {
        return at
    }
    for (let day = today; ; day -= DAY) {
        const open = inNewYork(day, 10 * 60 + 30)
        if (stockDayOf(day) !== null && open <= at) {
            return open
        }
    }
}

/** Noon of the last Saturday. */
function onWeekend(at: number): number {
    const today = newYorkDay(at)
    const saturday = today - ((new Date(today).getUTCDay() + 1) % 7) * DAY
    const noon = inNewYork(dayOf(saturday), 12 * 60)

    return noon <= at ? noon : noon - 7 * DAY
}

/** A moment at which there was time to lose something. */
const duringDay = (at: number): Market => ({ from: new Date(inSession(at)) })

const STAGES: readonly Stage[] = [
    {
        name: 'default',
        title: 'Everything works',
        description:
            'The accounts that the mock was started with, and nothing goes wrong.',
    },
    {
        name: 'everything',
        title: 'A bit of everything',
        description:
            'An account of every kind, with positions, orders in every state, strategies, signals and trades.',
        people: everything,
    },
    {
        name: 'new-person',
        title: 'New person',
        description:
            'Somebody who just signed up, with one untouched paper account and no strategy, order or result.',
        people: () => ({
            accounts: [{ broker: 'traderspost', mode: 'paper', isNew: true }],
            strategies: [],
        }),
    },
    {
        name: 'no-broker',
        title: 'No broker connected',
        description: 'There is no account at all until one is connected.',
        people: () => ({ accounts: [], strategies: [] }),
    },
    {
        name: 'empty-accounts',
        title: 'Empty accounts',
        description:
            'A paper and a live account without money, positions, orders or results.',
        people: () => ({
            accounts: [
                { broker: 'alpaca', mode: 'paper', cash: 0, isNew: true },
                { broker: 'ts', mode: 'live', cash: 0, isNew: true },
            ],
            strategies: [],
        }),
    },
    {
        name: 'connection-lost',
        title: 'Broker signed out',
        description:
            'The sign-in at one broker is over, so its account cannot be read or traded until it is connected again.',
        brokers: { trouble: 'signed-out' },
    },
    {
        name: 'broker-down',
        title: 'Brokers do not answer',
        description:
            'TradersPost works, but every request to a broker fails and no order or position streams.',
        brokers: { trouble: 'down' },
    },
    {
        name: 'market-closed',
        title: 'Market closed',
        description:
            'It is a Saturday: only crypto trades, other prices stand still, and orders wait for the market to open.',
        market: at => ({ from: new Date(onWeekend(at)), hours: 'real' }),
    },
    {
        name: 'market-hours',
        title: 'Real market hours',
        description:
            'Every market opens and closes as the real one does, with its holidays. Prices stand still while it is closed, and orders wait.',
        market: () => ({ hours: 'real' }),
    },
    {
        name: 'fast-market',
        title: 'Fast market',
        description: 'Prices move by a percent and more within minutes.',
        market: () => ({ mood: 'fast' }),
    },
    {
        name: 'crash',
        title: 'Crash',
        description:
            'Every market falls by about a tenth, most of it in the first minutes.',
        market: () => ({ mood: 'crash' }),
    },
    {
        name: 'halted',
        title: 'Trading halted',
        description:
            'AAPL does not trade: its price stands still, and orders in it wait.',
        market: () => ({ halted: ['AAPL'] }),
    },
    {
        name: 'losing-day',
        title: 'Big losing day',
        description:
            'The accounts lost a large part of their value today, and have losing positions open.',
        people: losers,
        market: duringDay,
    },
    {
        name: 'daily-limit',
        title: 'Daily loss limit hit',
        description:
            'After a losing day no account can open a position until the end of the session. Positions can still be closed.',
        people: losers,
        market: duringDay,
        brokers: { isLocked: true },
    },
    {
        name: 'slow-api',
        title: 'Slow API',
        description: 'Every answer takes three seconds.',
        conditions: { delay: 3_000 },
    },
    {
        name: 'api-errors',
        title: 'API errors',
        description:
            'Calls fail for a while and then work again: four answer 500 after every four that work.',
        conditions: { failures: 'some' },
    },
    {
        name: 'api-down',
        title: 'API down',
        description: 'Every call answers 503, and there are no streams.',
        conditions: { failures: 'all', streams: 'off' },
    },
    {
        name: 'stream-drops',
        title: 'Streams drop',
        description:
            'Every ten seconds something breaks: in turn the line to the brokers, the connection with a goodbye, and the connection without one.',
        conditions: { streams: 'drop' },
    },
    {
        name: 'stream-unavailable',
        title: 'No streams',
        description:
            'The API answers, but no stream can be opened, so that an app has to ask for what is new.',
        conditions: { streams: 'off' },
    },
    {
        name: 'rate-limited',
        title: 'Rate limited',
        description:
            'Only five calls work in ten seconds. The others answer 429 and say how long to wait.',
        conditions: { mostCalls: 5 },
    },
    {
        name: 'sign-in-expired',
        title: 'Sign-in expired',
        description:
            'Every token from before is over and cannot be renewed, so the person has to sign in again.',
        conditions: { isSignedOut: true },
    },
    {
        name: 'read-only',
        title: 'Read only',
        description:
            'The app may look at everything, but may not trade or change anything.',
        conditions: { without: 'write:' },
    },
    {
        name: 'no-live-trading',
        title: 'No live trading',
        description:
            'The app may trade in paper accounts only, and sees the live ones.',
        conditions: { without: 'write:trading:live' },
    },
    {
        name: 'billing-stopped',
        title: 'Plan ended',
        description:
            'The plan of the customer ended, and every call answers 402.',
        conditions: { isUnpaid: true, streams: 'off' },
    },
    {
        name: 'orders-rejected',
        title: 'Orders rejected',
        description:
            'The broker rejects every order: market orders at once, the others after it took them.',
        rules: { fills: 'refused' },
    },
    {
        name: 'partial-fills',
        title: 'Partial fills',
        description: 'Orders fill in three parts, a second or more apart.',
        rules: { fills: 'parts' },
    },
    {
        name: 'orders-wait',
        title: 'Orders do not fill',
        description:
            'Every order stays open, so that it can be changed and canceled.',
        rules: { fills: 'never' },
    },
    {
        name: 'delayed-quotes',
        title: 'Delayed quotes',
        description: 'Quotes are fifteen minutes old, and say so.',
        market: () => ({ quoteDelay: 15 }),
    },
    {
        name: 'many-accounts',
        title: 'Many accounts',
        description:
            'Forty accounts at ten brokers, with thousands of trades to page through.',
        people: crowd,
    },
]

/** The scenarios, for a menu or a list. */
export const SCENARIOS: readonly Scenario[] = STAGES.map(
    ({ name, title, description }) => ({ name, title, description }),
)

export function stageOf(name: string): Stage {
    const stage = STAGES.find(one => one.name === name)
    if (stage === undefined) {
        const known = STAGES.map(one => one.name).join(', ')
        throw new Error(`The mock has no scenario "${name}", only ${known}.`)
    }

    return stage
}
