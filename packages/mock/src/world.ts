// All that the customer has: the accounts, the strategies and the results. Another scenario can bring another one.
import {
    accountsOf,
    infoOf,
    type MockAccount,
    type StreamedAccount,
} from './accounts.ts'
import { MockAnalytics, type Owners } from './analytics.ts'
import {
    Automation,
    DEFAULT_STRATEGY,
    keep,
    type StartStrategy,
} from './automation.ts'
import type { Change, Rules } from './broker.ts'
import type { Call } from './call.ts'
import { endOfSession } from './hours.ts'
import { now } from './market.ts'
import { only, Problem } from './problem.ts'
import { CUSTOMER, type MockStreams, type Trouble } from './stream.ts'

/** The trades that the stream tells of. */
const TOLD = ['submitted', 'failed', 'rejected', 'ignored', 'replaced']

/** What goes wrong at the brokers. */
export interface AtBrokers {
    /** `down` at all of them, or the sign-in at one is `signed-out`. */
    trouble?: 'down' | 'signed-out'
    /** No position can be opened in any account until the end of the day. */
    isLocked?: boolean
}

export class World {
    readonly url: string
    readonly rules: Rules
    readonly accounts: StreamedAccount[]
    readonly automation: Automation
    readonly analytics: MockAnalytics
    #streams: () => MockStreams
    #brokers: AtBrokers

    /** `accounts` is filled, so that whoever has the list sees those of this world in it. */
    constructor({
        url,
        rules,
        accounts,
        start,
        strategies = [DEFAULT_STRATEGY],
        brokers,
        streams,
    }: {
        url: string
        rules: Rules
        accounts: StreamedAccount[]
        start: readonly MockAccount[]
        strategies?: readonly StartStrategy[] | undefined
        brokers: AtBrokers
        streams: () => MockStreams
    }) {
        this.url = url
        this.rules = rules
        this.#streams = streams
        this.#brokers = brokers
        // Made before the list changes, as an account can be wrong.
        const made = accountsOf(start, rules, this.changed)
        accounts.splice(0, accounts.length, ...made)
        this.accounts = accounts
        this.automation = new Automation({
            accounts,
            strategies,
            url,
            rules,
            told: {
                signal: ({ id, webhook_id }, event) =>
                    this.#streams().happened('signal', event, {
                        id,
                        webhook_id,
                    }),
                trade: (
                    { id, subscription_id, status },
                    strategy_id,
                    event,
                ) => {
                    if (TOLD.includes(event)) {
                        this.#streams().happened('trade', event, {
                            id,
                            subscription_id,
                            strategy_id,
                            status,
                        })
                    }
                },
            },
        })
        this.analytics = new MockAnalytics(
            accounts,
            ownersIn(this.automation),
            url,
        )
        this.meet(brokers)
    }

    /** What is at the brokers from now on. */
    meet(brokers: AtBrokers): void {
        const until = brokers.isLocked ? endOfSession(now()) : 0
        const wasLocked = this.#brokers.isLocked
        this.#brokers = brokers
        for (const account of this.accounts) {
            account.login.isExpired = false
            if (brokers.isLocked || wasLocked) {
                account.lockedUntil = until
            }
        }
        // TradersPost has no sign-in of its own that could be over.
        const first =
            this.accounts.find(({ slug }) => slug !== 'traderspost') ??
            this.accounts[0]
        if (first !== undefined) {
            first.login.isExpired = brokers.trouble === 'signed-out'
        }
    }

    tick = (): void => {
        for (const { broker } of this.accounts) {
            broker.tick()
        }
        this.automation.tick()
    }

    /** Takes note of a change in an account, and tells of it. */
    changed = (account: StreamedAccount, change: Change): void => {
        if (change.type === 'result') {
            this.analytics.addRoundTrip(account, change.result)
            this.analyticsChanged()
        } else {
            this.#streams().changed(account, change)
        }
    }

    analyticsChanged(): void {
        this.#streams().happened('analytics', 'updated', { id: CUSTOMER })
    }

    /** Tells who can be reached, after some of them were turned on or off. */
    accessChanged(): void {
        this.#streams().accessChanged()
    }

    remove(gone: readonly StreamedAccount[]): void {
        const ids = gone.map(({ id }) => id)
        keep(this.accounts, one => !gone.includes(one))
        this.automation.forget(ids)
        for (const id of ids) {
            this.analytics.forget(id)
        }
        this.accessChanged()
    }

    accountAt(id: string): StreamedAccount | undefined {
        return this.accounts.find(one => one.id === id)
    }

    /** The account that a call is for. */
    account({ id }: Call): StreamedAccount {
        return only(this.accountAt(id), 'connection account')
    }

    /** That the broker of an account answers. */
    reach(account: StreamedAccount): void {
        if (!(account.isOn && account.login.isOn)) {
            throw new Problem(
                409,
                'connection_account_disabled',
                'The account is turned off.',
            )
        }
        const failure = this.failureOf(account)
        if (failure !== null) {
            const { kind, broker, status, status_text, next_step, log_id } =
                failure
            throw new Problem(502, 'broker_request_failed', failure.message, {
                extra: {
                    kind,
                    broker,
                    broker_status: status,
                    broker_status_text: status_text,
                    next_step,
                    support_email: null,
                    connection_id: account.login.id,
                    log_id,
                },
            })
        }
    }

    /** What the broker of an account answers in place of what is asked, or null. */
    failureOf(account: StreamedAccount) {
        const trouble = this.troubleOf(account)
        if (trouble === null) {
            return null
        }
        const broker = infoOf(account).name
        const isOut = trouble === 'auth_failed'

        return {
            kind: isOut ? 'authentication_failed' : 'broker_unavailable',
            broker,
            status: isOut ? 401 : 503,
            status_text: isOut ? 'Unauthorized' : 'Service Unavailable',
            next_step: isOut ? 'reconnect' : 'retry_later',
            support_email: null,
            log_id: null,
            message: isOut
                ? `The sign-in at ${broker} is over. Connect it again.`
                : `${broker} does not answer. Try again later.`,
        }
    }

    troubleOf = ({ login }: StreamedAccount): Trouble | null =>
        login.isExpired
            ? 'auth_failed'
            : this.#brokers.trouble === 'down'
              ? 'upstream'
              : null
}

/** Which strategy a result is of: the one that trades the symbol in that account. */
const ownersIn = ({ strategies, subscriptions }: Automation): Owners => ({
    of: (account, root) => {
        const found = subscriptions.find(
            one =>
                one.connection_account_id === account &&
                one.tickers.includes(root),
        )

        return found === undefined
            ? null
            : { strategy: found.strategy_id, subscription: found.id }
    },
    nameOf: id => strategies.find(one => one.id === id)?.name ?? null,
})
