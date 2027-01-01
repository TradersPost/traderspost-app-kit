// The accounts of the customer and the logins at their brokers, and how the API tells of them.
import { type Change, MockBroker, type Rules, type Start } from './broker.ts'
import {
    ALPACA,
    BROKERS,
    brokerOf,
    COINBASE,
    type MockBrokerInfo,
    TRADERSPOST,
    TRADESTATION,
    TRADOVATE,
} from './brokers.ts'
import { now } from './market.ts'

/** An account to start with. */
export interface MockAccount extends Start {
    /** The slug of its broker: `traderspost`, `coinbase`, `alpaca`, `ts` for TradeStation, `tradovate`, `tradier`, `ibkr`, `kraken`, `oanda` or `topstep`. */
    broker: string
    mode: 'paper' | 'live'
    /** What the customer calls it. The broker and the mode when it is left out. */
    name?: string
    /** Accounts at a broker with the same login are one connection. Each has its own when it is left out. */
    login?: string
    /** Whether it is turned off. */
    isOff?: boolean
    /** Without the results of the last months. */
    isNew?: boolean
}

/** What the customer signed in to at a broker. */
export interface Login {
    id: string
    name: string
    isOn: boolean
    /** The sign-in at the broker is over, and only the customer can do it again. */
    isExpired: boolean
    /** Until when no position can be opened in its accounts. */
    lockedUntil: number
    connectedAt: string
}

export interface StreamedAccount {
    id: string
    mode: string
    slug: string
    name: string
    broker: MockBroker
    login: Login
    isOn: boolean
    isNew: boolean
    lossToday: number
    lockedUntil: number
}

/** One account at each broker, two of them with real money, as far as anything here is real. */
export const ACCOUNTS: MockAccount[] = [
    { broker: TRADERSPOST.slug, mode: 'paper' },
    { broker: COINBASE.slug, mode: 'live' },
    { broker: ALPACA.slug, mode: 'paper' },
    { broker: TRADESTATION.slug, mode: 'live' },
    { broker: TRADOVATE.slug, mode: 'paper' },
]

const CONNECTED = '2026-01-02T15:00:00+00:00'

/** Makes the accounts. Whoever asks is told of every change in them. */
export function accountsOf(
    asked: readonly MockAccount[],
    rules: Rules,
    onChange: (account: StreamedAccount, change: Change) => void,
): StreamedAccount[] {
    const logins = new Map<string, Login>()

    return asked.map(
        (
            {
                broker: slug,
                mode,
                name: given,
                login: shared,
                isOff = false,
                isNew = false,
                ...start
            },
            index,
        ) => {
            const info = brokerOf(slug)
            if (info === undefined) {
                const known = BROKERS.map(one => one.slug).join(', ')
                throw new Error(
                    `The mock has no broker "${slug}", only ${known}.`,
                )
            }
            const id = `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`
            const name =
                given ?? `${info.name} ${mode === 'live' ? 'Live' : 'Paper'}`
            const key = shared === undefined ? id : `${slug} ${shared}`
            const login = logins.get(key) ?? {
                id,
                name: shared ?? name,
                isOn: true,
                isExpired: false,
                lockedUntil: 0,
                connectedAt: CONNECTED,
            }
            logins.set(key, login)
            const account: StreamedAccount = {
                id,
                mode,
                slug: info.slug,
                name,
                login,
                isOn: !isOff,
                isNew,
                lossToday: start.lossToday ?? 0,
                lockedUntil: 0,
                broker: new MockBroker(
                    change => onChange(account, change),
                    start,
                    { info, rules },
                ),
            }

            return account
        },
    )
}

export function infoOf({ slug }: { slug: string }): MockBrokerInfo {
    const info = brokerOf(slug)
    if (info === undefined) {
        throw new Error(`The mock has no broker "${slug}".`)
    }

    return info
}

export const platformOf = (account: { slug: string }): string =>
    infoOf(account).platform ?? account.slug

/** Until when no position can be opened in it, or null. */
export const lockOf = ({
    lockedUntil,
    login,
}: Pick<StreamedAccount, 'lockedUntil' | 'login'>): number | null => {
    const until = Math.max(lockedUntil, login.lockedUntil)

    return until > now() ? until : null
}

/** Both fields that tell of a lock. */
const lockFields = (until: number | null) => ({
    entry_locked: until !== null,
    entry_lock_until: until === null ? null : new Date(until).toISOString(),
})

const numberOf = ({ id, mode }: StreamedAccount): string => {
    const place = Number(id.slice(-12))
    const more = place > 5 ? `-${place}` : ''

    return `DEMO-${mode.toUpperCase()}${more}`
}

/** An account in a list of accounts. */
export const accountBody = (account: StreamedAccount) => ({
    ...summaryOf(account),
    connection_id: account.login.id,
    broker_id: infoOf(account).id,
    broker: infoOf(account).name,
    broker_slug: account.slug,
    platform_broker_slug: platformOf(account),
    logo_url: null,
})

/** An account in its connection. */
const summaryOf = (account: StreamedAccount) => ({
    id: account.id,
    name: account.name,
    mode: account.mode,
    enabled: account.isOn && account.login.isOn,
    broker_account_id: numberOf(account),
    display_account_id: numberOf(account),
    ...lockFields(lockOf(account)),
})

/** A login with the accounts in it. */
export function connectionBody(
    login: Login,
    accounts: readonly StreamedAccount[],
) {
    const own = accounts.filter(one => one.login === login)
    const [first] = own
    if (first === undefined) {
        throw new Error('A login without an account is no connection.')
    }
    const modes = new Set(own.map(({ mode }) => mode))

    return {
        id: login.id,
        name: login.name,
        broker_id: infoOf(first).id,
        broker: infoOf(first).name,
        broker_slug: first.slug,
        platform_broker_slug: platformOf(first),
        mode: modes.size === 1 ? first.mode : null,
        active: login.isOn && !login.isExpired,
        expired: login.isExpired,
        expiring_soon: false,
        trouble_connecting: login.isExpired,
        reconnect_required: login.isExpired,
        next_steps: login.isExpired ? ['reconnect'] : [],
        accounts: own.map(summaryOf),
        expires_at: login.isExpired
            ? new Date(now() - 3_600_000).toISOString()
            : null,
        refreshed_at: login.connectedAt,
        created_at: login.connectedAt,
        updated_at: login.connectedAt,
        ...lockFields(login.lockedUntil > now() ? login.lockedUntil : null),
    }
}

/** The logins of the accounts, each once. */
export const loginsOf = (accounts: readonly StreamedAccount[]): Login[] => [
    ...new Set(accounts.map(({ login }) => login)),
]
