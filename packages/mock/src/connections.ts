// What can be read and changed of the connections and their accounts: on and off, locks, a new one, and a paper account that starts over.
import { randomUUID } from 'node:crypto'
import {
    accountBody,
    accountsOf,
    connectionBody,
    infoOf,
    type Login,
    loginsOf,
    type StreamedAccount,
} from './accounts.ts'
import { brokerOf } from './brokers.ts'
import { type Call, Reply, sorted } from './call.ts'
import { fitting, holds, pageOf } from './lists.ts'
import { locked } from './lock.ts'
import { now } from './market.ts'
import type { OperationId } from './operations.ts'
import { invalid, only, Problem } from './problem.ts'
import type { World } from './world.ts'

/** What answers a call. */
export type Handlers<Id extends OperationId> = Record<
    Id,
    (call: Call) => unknown
>

const TWO_MODES = ['paper', 'live']

/** The accounts that a call names, each with an id and maybe a mode. */
function selectedIn(call: Call): string[] {
    const { accounts } = call.body
    if (!Array.isArray(accounts) || accounts.length === 0) {
        throw invalid('accounts', 'Name at least one account.')
    }

    return accounts.map((one, i) => {
        const { id, mode } = Object(one) as Record<string, unknown>
        if (typeof id !== 'string') {
            throw invalid(`accounts[${i}].id`, 'It must be an id.')
        }
        if (
            mode !== undefined &&
            mode !== null &&
            !TWO_MODES.includes(`${mode}`)
        ) {
            throw invalid(`accounts[${i}].mode`, 'It must be paper or live.')
        }

        return id
    })
}

const reference = ({ id, mode }: StreamedAccount) => ({ id, mode })

export function connectionHandlers(world: World) {
    const { accounts } = world
    const loginOf = (id: string): Login | undefined =>
        loginsOf(accounts).find(one => one.id === id)
    const accountsIn = (logins: readonly Login[]): StreamedAccount[] =>
        accounts.filter(({ login }) => logins.includes(login))
    const modesIn = (logins: readonly Login[]): string[] =>
        accountsIn(logins).map(({ mode }) => mode)
    const bodyOf = (login: Login) => connectionBody(login, accounts)

    // --------------------------------------------------------------------------------------------------- connections

    function toggleLogins(call: Call, isOn: boolean) {
        const { found, not_found } = sorted(call.ids(), loginOf)
        call.needsSides(modesIn(found))
        const changing = found.filter(one => one.isOn !== isOn)
        const unchanged = found
            .filter(one => one.isOn === isOn)
            .map(({ id }) => id)

        return call.answer(
            {
                would_change: changing.map(login => ({
                    id: login.id,
                    modes: modesIn([login]),
                    target_enabled: isOn,
                })),
                unchanged,
                not_found,
            },
            () => {
                turn(changing, isOn)

                return {
                    succeeded: changing.map(({ id }) => id),
                    unchanged,
                    not_found,
                }
            },
        )
    }

    function toggleLogin(call: Call, isOn: boolean) {
        const login = only(loginOf(call.id), 'connection')
        call.needsSides(modesIn([login]))
        const changed = login.isOn !== isOn

        return call.answer(
            {
                would_change: changed
                    ? [
                          {
                              id: login.id,
                              modes: modesIn([login]),
                              target_enabled: isOn,
                          },
                      ]
                    : [],
                unchanged: changed ? [] : [login.id],
                not_found: [],
            },
            () => {
                turn([login], isOn)

                return { id: login.id, enabled: isOn, changed }
            },
        )
    }

    function turn(items: { isOn: boolean }[], isOn: boolean): void {
        for (const item of items) {
            item.isOn = isOn
        }
        world.accessChanged()
    }

    function mustBeOpen(locks: { lockedUntil: number }[]): void {
        if (locks.some(one => one.lockedUntil > now())) {
            throw new Problem(
                409,
                'entry_locked',
                'It cannot be deleted while it is locked.',
            )
        }
    }

    function create(call: Call) {
        const { broker_id, mode } = call.body
        const info = brokerOf(String(broker_id))
        if (info === undefined || info.id !== broker_id) {
            throw invalid('broker_id', 'There is no such broker.')
        }
        if (
            mode !== undefined &&
            mode !== null &&
            !TWO_MODES.includes(`${mode}`)
        ) {
            throw invalid('mode', 'It must be paper or live.')
        }
        const { id, name, slug } = info
        if (slug !== 'traderspost') {
            const authorization = {
                broker: { id, name, slug },
                mode: mode ?? null,
                flow: 'oauth',
                authorization_url: `${world.url}/connect/${slug}`,
                steps: [
                    {
                        code: 'open_authorization_url',
                        title: `Sign in at ${name}`,
                        url: `${world.url}/connect/${slug}`,
                    },
                ],
                expires_at: null,
                connections_url: '/v1/connections',
            }
            const answer = {
                status: 'authorization_required',
                connection: null,
                authorization,
            }

            return new Reply(
                call.isDry ? 200 : 202,
                call.answer(answer, () => answer),
            )
        }

        return new Reply(
            call.isDry ? 200 : 201,
            call.answer(
                {
                    status: 'would_create',
                    connection: null,
                    authorization: null,
                },
                () => {
                    const account = connect(slug)

                    return {
                        status: 'created',
                        connection: bodyOf(account.login),
                        authorization: null,
                    }
                },
            ),
        )
    }

    /** One more account, as when the customer signed in at the broker. */
    function connect(slug: string): StreamedAccount {
        const [account] = accountsOf(
            [
                {
                    broker: slug,
                    mode: 'paper',
                    name: `TradersPost Paper ${accounts.length + 1}`,
                    isNew: true,
                },
            ],
            world.rules,
            world.changed,
        )
        const made = only(account)
        made.id = randomUUID()
        made.login.id = made.id
        made.login.connectedAt = new Date(now()).toISOString()
        accounts.push(made)
        world.accessChanged()

        return made
    }

    const deleteLogins = (logins: Login[]) => {
        mustBeOpen([...logins, ...accountsIn(logins)])
        world.remove(accountsIn(logins))
    }

    // ------------------------------------------------------------------------------------------------------ accounts

    const accountOf = (id: string) => accounts.find(one => one.id === id)

    function toggleAccounts(call: Call, isOn: boolean) {
        const { found, not_found } = sorted(selectedIn(call), accountOf)
        call.needsSides(found.map(({ mode }) => mode))
        const changing = found.filter(one => one.isOn !== isOn)
        const unchanged = found.filter(one => one.isOn === isOn).map(reference)

        return call.answer(
            {
                would_change: changing.map(one => ({
                    ...reference(one),
                    name: one.name,
                    target_enabled: isOn,
                })),
                unchanged,
                not_found,
            },
            () => {
                turn(changing, isOn)

                return {
                    succeeded: changing.map(reference),
                    unchanged,
                    not_found,
                }
            },
        )
    }

    function toggleAccount(call: Call, isOn: boolean) {
        const account = only(accountOf(call.id), 'connection account')
        call.needsSides([account.mode])
        const changed = account.isOn !== isOn

        return call.answer(
            {
                would_change: changed
                    ? [
                          {
                              ...reference(account),
                              name: account.name,
                              target_enabled: isOn,
                          },
                      ]
                    : [],
                unchanged: changed ? [] : [reference(account)],
                not_found: [],
            },
            () => {
                turn([account], isOn)

                return { ...reference(account), enabled: isOn, changed }
            },
        )
    }

    const siblings = ({ id, login }: StreamedAccount) =>
        accounts.filter(one => one.login === login && one.id !== id).length

    function removing(call: Call, found: StreamedAccount[], lost: string[]) {
        call.needsSides(found.map(({ mode }) => mode))

        return {
            preview: {
                would_delete: found.map(one => ({
                    ...reference(one),
                    name: one.name,
                })),
                not_found: lost,
            },
            remove: () => {
                mustBeOpen(found.flatMap(one => [one, one.login]))
                world.remove(found)
            },
        }
    }

    function reset(call: Call) {
        const account = only(accountOf(call.id), 'connection account')
        if (account.slug !== 'traderspost') {
            throw new Problem(
                422,
                'not_traderspost_paper',
                'Only a paper account of TradersPost can be reset.',
            )
        }
        const {
            reset_amount: amount,
            reset_positions: positions = false,
            reset_orders: orders = false,
        } = call.body
        if (!(Number(amount) > 0)) {
            throw invalid('reset_amount', 'The amount must be above 0.')
        }
        const plan = {
            reset_amount: String(amount),
            reset_positions: positions === true,
            reset_orders: orders === true,
        }

        return call.answer(
            {
                would_reset: {
                    id: account.login.id,
                    name: account.login.name,
                    ...plan,
                    suggested_reset_amount: account.broker.account().equity,
                },
            },
            () => {
                account.broker.reset(Number(amount), {
                    positions: plan.reset_positions,
                    orders: plan.reset_orders,
                })

                return {
                    connection: bodyOf(account.login),
                    paper_portfolio_value: Number(amount).toFixed(2),
                }
            },
        )
    }

    return {
        listConnections: ({ query }) =>
            pageOf(
                fitting(loginsOf(accounts).map(bodyOf), query, {
                    name: holds('name'),
                    broker: (one, wanted) =>
                        [one.broker_slug, one.broker_id].includes(wanted),
                    enabled: (one, wanted) => String(one.active) === wanted,
                }),
                query,
            ),
        getConnection: call => bodyOf(only(loginOf(call.id), 'connection')),
        createConnection: create,
        enableConnections: call => toggleLogins(call, true),
        disableConnections: call => toggleLogins(call, false),
        enableConnection: call => toggleLogin(call, true),
        disableConnection: call => toggleLogin(call, false),
        lockConnections: call => {
            const some = sorted(call.ids(), loginOf)
            call.needsSides(modesIn(some.found))

            return locked(call, some)
        },
        lockConnection: call => {
            const login = only(loginOf(call.id), 'connection')
            call.needsSides(modesIn([login]))

            return locked(call, { found: [login], not_found: [] })
        },
        deleteConnections: call => {
            const { found, not_found } = sorted(call.ids(), loginOf)
            call.needsSides(modesIn(found))

            return call.answer(
                {
                    would_delete: found.map(({ id, name }) => ({ id, name })),
                    not_found,
                },
                () => {
                    deleteLogins(found)

                    return { succeeded: found.map(({ id }) => id), not_found }
                },
            )
        },
        deleteConnection: call => {
            const login = only(loginOf(call.id), 'connection')
            const { id, name } = login
            call.needsSides(modesIn([login]))

            return call.answer({ would_delete: [{ id, name }] }, () => {
                deleteLogins([login])

                return { id, deleted: true }
            })
        },

        listConnectionAccounts: ({ query }) =>
            pageOf(
                fitting(accounts.map(accountBody), query, {
                    connection_id: (one, wanted) =>
                        one.connection_id === wanted,
                    mode: (one, wanted) => one.mode === wanted,
                    name: holds('name'),
                    broker: (one, wanted) =>
                        [one.broker_slug, one.broker_id].includes(wanted),
                }),
                query,
            ),
        getConnectionAccount: call => accountBody(world.account(call)),
        enableConnectionAccounts: call => toggleAccounts(call, true),
        disableConnectionAccounts: call => toggleAccounts(call, false),
        enableConnectionAccount: call => toggleAccount(call, true),
        disableConnectionAccount: call => toggleAccount(call, false),
        lockConnectionAccounts: call => {
            const some = sorted(call.ids(), accountOf)
            call.needsSides(some.found.map(({ mode }) => mode))

            return locked(call, some, siblings)
        },
        lockConnectionAccount: call => {
            const account = only(accountOf(call.id), 'connection account')
            call.needsSides([account.mode])

            return locked(call, { found: [account], not_found: [] }, siblings)
        },
        deleteConnectionAccounts: call => {
            const { found, not_found } = sorted(selectedIn(call), accountOf)
            const { preview, remove } = removing(call, found, not_found)

            return call.answer(preview, () => {
                remove()

                return { succeeded: found.map(({ id }) => id), not_found }
            })
        },
        deleteConnectionAccount: call => {
            const account = only(accountOf(call.id), 'connection account')
            const { preview, remove } = removing(call, [account], [])

            return call.answer(preview, () => {
                remove()

                return { id: account.id, deleted: true }
            })
        },
        resetConnectionAccount: reset,
        verifyConnectionAccount: call => {
            const account = world.account(call)

            return verificationOf(
                account,
                bodyOf(account.login),
                call.query.get('probe') !== 'false',
                world.failureOf(account),
            )
        },
    } satisfies Partial<Handlers<OperationId>>
}

/** Whether a connection works, and what its account may do. */
function verificationOf(
    account: StreamedAccount,
    connection: ReturnType<typeof connectionBody>,
    isProbing: boolean,
    failed: ReturnType<World['failureOf']>,
) {
    const { message: error = null, ...failure } = (isProbing && failed) || {}
    const classes = Object.keys(infoOf(account).orderTypes)
    const { buying_power: power, type } = account.broker.account()
    const { broker_account_id, display_account_id } = accountBody(account)
    const isReached = isProbing && failed === null

    return {
        connection,
        mode: account.mode,
        probe: {
            attempted: isProbing,
            reachable: isProbing ? isReached : null,
            error,
            failure: error === null ? null : failure,
        },
        permissions: {
            connection_asset_classes: classes,
            account: isReached
                ? {
                      type,
                      broker_account_id,
                      display_account_id,
                      asset_classes: classes,
                      has_buying_power: Number(power.stock) > 0,
                      stock_buying_power: power.stock,
                      options_buying_power: power.options,
                      day_trading_buying_power: power.day_trading,
                      trading_blocked: false,
                      account_blocked: false,
                      transfers_blocked: null,
                      trade_suspended_by_user: null,
                      shorting_enabled: type === 'cash' ? false : null,
                      pattern_day_trader: null,
                      options_approved_level: null,
                  }
                : null,
        },
        next_steps: [
            ...(account.login.isExpired ? ['reconnect'] : []),
            ...(isReached && Number(power.stock) <= 0
                ? ['check_buying_power']
                : []),
        ],
    }
}
