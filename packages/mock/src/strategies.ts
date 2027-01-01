// What can be read and changed of strategies, subscriptions, signals and trades.
import { randomUUID } from 'node:crypto'
import { infoOf, lockOf, type StreamedAccount } from './accounts.ts'
import {
    type Automation,
    keep,
    type Payload,
    problemOfSignal,
    type Strategy,
    type Subscription,
    type Trade,
} from './automation.ts'
import { type Call, sorted } from './call.ts'
import type { Handlers } from './connections.ts'
import { fitting, holds, isAsked, pageOf, same } from './lists.ts'
import { LISTINGS, listingOf, now } from './market.ts'
import type { OperationId } from './operations.ts'
import { invalid, missing, only, Problem } from './problem.ts'
import { marketHoursOf } from './reference.ts'
import { changedIn, checkedTickers, configured, isSetting } from './settings.ts'
import type { World } from './world.ts'

type Input = Record<string, unknown>

const ASSETS = [
    'us_equity',
    'futures',
    'option',
    'index_options',
    'crypto',
    'crypto_futures',
    'forex',
]
/** What can be written of a strategy and of a subscription besides the settings, and under which name it is read. */
const PLAIN = ['name', 'allow_any_ticker', 'asset_class', 'tickers', 'enabled']
const NOTICES = ['notifications_choice', 'emails_to_notify']
const OF_STRATEGY = [
    ...PLAIN,
    ...NOTICES,
    'description',
    'style',
    'allow_auto_submit',
    'allow_live_trading',
    'allow_batch_signals',
    'allowed_sender',
    'limit_to_ip_addresses',
    'defaults',
]
const OF_SUBSCRIPTION = [
    ...PLAIN,
    ...NOTICES,
    'auto_submit',
    'strategy_id',
    'connection_account_id',
    'mode',
]
const OF_TRADE = ['connection_account_id', 'mode']

function checkFields(input: Input, known: string[]): void {
    const unknown = Object.keys(input).find(
        field => !known.includes(field) && !isSetting(field),
    )
    if (unknown !== undefined) {
        throw invalid(unknown, `There is no field "${unknown}".`)
    }
    const { asset_class: assetClass, name } = input
    if (assetClass !== undefined && !ASSETS.includes(String(assetClass))) {
        throw invalid('asset_class', `It must be ${ASSETS.join(', ')}.`)
    }
    if (name !== undefined && String(name ?? '').trim() === '') {
        throw invalid('name', 'It needs a name.')
    }
}

/** In the order that is asked for: the newest first when it is left out. */
function ordered<
    Item extends { name: string; created_at: string; updated_at: string },
>(items: readonly Item[], { query }: Call): Item[] {
    const order = query.get('order_by') ?? 'newest_first'
    const field = { name: 'name', last_updated: 'updated_at' }[order]

    return items.toSorted((a, b) =>
        field === 'name'
            ? a.name.localeCompare(b.name)
            : field === 'updated_at'
              ? b.updated_at.localeCompare(a.updated_at)
              : b.created_at.localeCompare(a.created_at),
    )
}

/** What can be turned on and off. */
interface Switchable {
    id: string
    name: string
    enabled: boolean
}

export function automationHandlers(world: World) {
    const automation: Automation = world.automation
    const { strategies, subscriptions, signals, trades } = automation
    const strategyOf = (id: unknown) => strategies.find(one => one.id === id)
    const subscriptionOf = (id: unknown) =>
        subscriptions.find(one => one.id === id)
    const followers = ({ id }: Strategy) =>
        subscriptions.filter(one => one.strategy_id === id)
    const modesOf = (some: Strategy[]) =>
        some.flatMap(one => followers(one).map(({ mode }) => mode))
    const moment = () => new Date(now()).toISOString()
    const bodyOf = (one: Subscription) => {
        const account = automation.accountOf(one)
        const until = account === undefined ? null : lockOf(account)

        return {
            ...one,
            entry_locked: until !== null,
            entry_lock_until:
                until === null ? null : new Date(until).toISOString(),
        }
    }
    /** Only what the customer owns can be changed. */
    const ownStrategy = (call: Call): Strategy => {
        const strategy = only(strategyOf(call.id), 'strategy')
        if (!strategy.owned) {
            throw missing('strategy')
        }

        return strategy
    }

    // ------------------------------------------------------------------------------------- what both lists have in common

    function toggleMany<Item extends Switchable>(
        call: Call,
        find: (id: string) => Item | undefined,
        { isOn, modes }: { isOn: boolean; modes: (items: Item[]) => string[] },
    ) {
        const { found, not_found } = sorted(call.ids(), find)
        call.needsSides(modes(found))
        const changing = found.filter(({ enabled }) => enabled !== isOn)
        const unchanged = found
            .filter(({ enabled }) => enabled === isOn)
            .map(({ id }) => id)

        return call.answer(
            {
                would_change: changing.map(one => changeOf(one, isOn)),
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

    const changeOf = (item: Switchable, isOn: boolean) => ({
        id: item.id,
        name: item.name,
        ...('strategy_id' in item && { target_enabled: isOn }),
    })

    function toggleOne<Item extends Switchable>(
        call: Call,
        item: Item,
        { isOn, modes }: { isOn: boolean; modes: string[] },
    ) {
        call.needsSides(modes)
        const changed = item.enabled !== isOn

        return call.answer(
            {
                would_change: changed ? [changeOf(item, isOn)] : [],
                unchanged: changed ? [] : [item.id],
                not_found: [],
            },
            () => {
                turn([item], isOn)

                return { id: item.id, enabled: isOn, changed }
            },
        )
    }

    function turn(items: Switchable[], isOn: boolean): void {
        for (const item of items) {
            Object.assign(item, { enabled: isOn, updated_at: moment() })
        }
    }

    // -------------------------------------------------------------------------------------------------------- strategies

    /** A strategy with what is written of it. */
    function written(strategy: Strategy, input: Input): Strategy {
        checkFields(input, OF_STRATEGY)
        const plain = Object.fromEntries(
            Object.entries(input).filter(
                ([field]) => field in strategy && field !== 'tickers',
            ),
        )
        const tickers =
            'tickers' in input
                ? checkedTickers(input.tickers)
                : strategy.tickers
        const next: Strategy = {
            ...strategy,
            ...plain,
            style: String(input.style ?? strategy.style),
            tickers,
            trade_configuration: configured(
                strategy.trade_configuration,
                input,
            ),
        }
        next.webhook = {
            ...strategy.webhook,
            name: next.name,
            asset_class: next.asset_class,
            tickers,
            allow_any_ticker: next.allow_any_ticker,
            allowed_sender: String(
                input.allowed_sender ?? strategy.webhook.allowed_sender,
            ),
            limit_to_ip_addresses: (input.limit_to_ip_addresses ??
                strategy.webhook.limit_to_ip_addresses) as string[],
        }

        return next
    }

    function createStrategy(call: Call) {
        const { body } = call
        if (typeof body.name !== 'string') {
            throw invalid('name', 'It needs a name.')
        }
        const [ticker] = checkedTickers(body.tickers)
        const assetClass = String(
            body.asset_class ??
                listingOf(ticker ?? '')?.assetClass ??
                'us_equity',
        )
        const strategy = written(
            {
                ...automation.strategy(body.name, { assetClass, at: moment() }),
                allow_live_trading: false,
            },
            body,
        )

        return call.answer({ strategy }, () => {
            automation.secrets.set(strategy.webhook.id, randomUUID())
            strategies.unshift(strategy)

            return strategy
        })
    }

    function updateStrategy(call: Call) {
        const strategy = ownStrategy(call)
        const next = written(strategy, call.body)
        const changed = changedIn(strategy, next)
        // Those with settings of their own keep them.
        const synced = followers(strategy).filter(
            one =>
                strategy.defaults &&
                changed.length > 0 &&
                changedIn(one.trade_configuration, strategy.trade_configuration)
                    .length === 0,
        )
        call.needsSides(
            synced.length > 0 ? synced.map(({ mode }) => mode) : ['paper'],
        )
        const ids = synced.map(({ id }) => id)

        return call.answer(
            { strategy: next, changed, synced_subscriptions: ids },
            () => {
                Object.assign(strategy, next, { updated_at: moment() })
                for (const one of synced) {
                    Object.assign(one, {
                        trade_configuration: next.trade_configuration,
                        tickers: next.tickers,
                        updated_at: moment(),
                    })
                }

                return { ...strategy, synced_subscriptions: ids }
            },
        )
    }

    function removing(call: Call, found: Strategy[]) {
        call.needsSides(modesOf(found))

        return {
            would: found.map(one => ({
                id: one.id,
                name: one.name,
                subscriptions: followers(one).length,
            })),
            remove: () => {
                const gone = new Set(found.map(({ id }) => id))
                keep(subscriptions, one => !gone.has(one.strategy_id))
                keep(strategies, one => !gone.has(one.id))
            },
        }
    }

    function grant(call: Call) {
        const strategy = ownStrategy(call)
        const { emails } = call.body
        if (!Array.isArray(emails) || emails.length === 0) {
            throw invalid('emails', 'Name at least one email address.')
        }
        const wrong = emails.findIndex(one => !/^\S+@\S+\.\S+$/.test(`${one}`))
        if (wrong !== -1) {
            throw invalid(`emails[${wrong}]`, 'It must be an email address.')
        }
        const asked = [...new Set(emails.map(String))]

        return call.answer(
            {
                strategy_id: strategy.id,
                name: strategy.name,
                would_grant_access_to: asked,
            },
            () => {
                const list = accessTo(strategy)
                for (const email of asked) {
                    const name = email.split('@')[0] ?? email
                    if (!list.some(one => one.account_name === name)) {
                        list.push({ id: randomUUID(), account_name: name })
                    }
                }

                return {
                    strategy_id: strategy.id,
                    addresses_asked_about: asked,
                }
            },
        )
    }

    function accessTo({ id }: Strategy) {
        const list = automation.access.get(id) ?? []
        automation.access.set(id, list)

        return list
    }

    function revoke(call: Call) {
        const list = accessTo(ownStrategy(call))
        const { found, not_found } = sorted(call.ids(), id =>
            list.find(one => one.id === id),
        )

        return call.answer(
            { would_revoke: found, subscriptions_turned_off: 0, not_found },
            () => {
                keep(list, one => !found.includes(one))

                return { succeeded: found.map(({ id }) => id), not_found }
            },
        )
    }

    // ------------------------------------------------------------------------------------------------------ subscriptions

    /** A subscription with what is written of it. */
    function subscribed(
        before: Subscription,
        input: Input,
        account: StreamedAccount,
    ): Subscription {
        checkFields(input, OF_SUBSCRIPTION)
        const plain = Object.fromEntries(
            Object.entries(input).filter(
                ([field]) => field in before && field !== 'tickers',
            ),
        )
        const settings = configured(before.trade_configuration, input)

        return {
            ...before,
            ...plain,
            mode: account.mode,
            tickers:
                'tickers' in input
                    ? checkedTickers(input.tickers)
                    : before.tickers,
            trade_configuration: settings,
            dropped_exit_legs: automation.droppedExits(
                settings,
                before.asset_class,
                account,
            ),
            warnings:
                (input.auto_submit ?? before.auto_submit) === false
                    ? ['Its trades wait until they are approved.']
                    : [],
        }
    }

    /** The account that a subscription is to trade in, when that can be. */
    function tradableIn(strategy: Strategy, { body }: Call): StreamedAccount {
        const account = world.accountAt(String(body.connection_account_id))
        if (account === undefined) {
            throw invalid('connection_account_id', 'There is no such account.')
        }
        if (body.mode !== undefined && body.mode !== account.mode) {
            throw invalid('mode', `The account is a ${account.mode} account.`)
        }
        if (!(strategy.asset_class in infoOf(account).orderTypes)) {
            throw new Problem(
                422,
                'connection_unavailable',
                `${infoOf(account).name} does not trade ${strategy.asset_class}.`,
            )
        }
        if (account.mode === 'live' && !strategy.allow_live_trading) {
            throw new Problem(
                422,
                'strategy_unavailable',
                'The strategy does not allow live trading.',
            )
        }

        return account
    }

    function createSubscription(call: Call) {
        const { body } = call
        const strategy = strategyOf(body.strategy_id)
        if (strategy === undefined) {
            throw invalid('strategy_id', 'There is no such strategy.')
        }
        const account = tradableIn(strategy, call)
        call.needsSides([account.mode])
        const base = automation.subscription(strategy, account, moment())
        const made = subscribed(
            base,
            { ...body, name: body.name ?? base.name },
            account,
        )
        const { strategy_id, connection_account_id, mode, enabled } = made
        const { dropped_exit_legs, warnings } = made

        return call.answer(
            {
                would_create: {
                    strategy_id,
                    connection_account_id,
                    mode,
                    enabled,
                    fields: body,
                    dropped_exit_legs,
                    warnings,
                },
            },
            () => {
                subscriptions.unshift(made)

                return bodyOf(made)
            },
        )
    }

    function updateSubscription(call: Call) {
        const before = only(subscriptionOf(call.id), 'subscription')
        const strategy = only(strategyOf(before.strategy_id), 'strategy')
        const isMoved = call.body.connection_account_id !== undefined
        const account = isMoved
            ? tradableIn(strategy, call)
            : only(automation.accountOf(before), 'connection account')
        call.needsSides([before.mode, account.mode])
        const next = subscribed(before, call.body, account)

        return call.answer(
            { subscription: bodyOf(next), changed: changedIn(before, next) },
            () => bodyOf(Object.assign(before, next, { updated_at: moment() })),
        )
    }

    const modesIn = (some: Subscription[]) => some.map(({ mode }) => mode)
    const toDelete = (one: Subscription) => ({
        id: one.id,
        name: one.name,
        strategy_name: strategyOf(one.strategy_id)?.name ?? '',
    })

    /** What is in the way of trading a subscription with real money. */
    function readiness(call: Call) {
        const subscription = only(subscriptionOf(call.id), 'subscription')
        const strategy = only(strategyOf(subscription.strategy_id), 'strategy')
        const { connection_id, connection_account_id } = call.body
        const wanted =
            connection_account_id ??
            world.accounts.find(({ login }) => login.id === connection_id)
                ?.id ??
            (connection_id === undefined
                ? subscription.connection_account_id
                : '')
        const account = world.accountAt(String(wanted))
        if (account === undefined) {
            throw missing('connection account')
        }
        const isLive = account.mode === 'live'
        const isTraded = strategy.asset_class in infoOf(account).orderTypes
        const problems = [
            !isLive && {
                code: 'paper_only_connection',
                message: 'The account has no real money.',
                next: 'choose_live_connection',
            },
            !subscription.enabled && {
                code: null,
                message: 'The subscription is turned off.',
                next: 'enable_subscription',
            },
            !strategy.allow_live_trading && {
                code: null,
                message: 'The strategy does not allow live trading.',
                next: 'allow_strategy_live_trading',
            },
            !(account.isOn && account.login.isOn) && {
                code: null,
                message: 'The account is turned off.',
                next: 'enable_connection_account',
            },
            account.login.isExpired && {
                code: null,
                message: 'The sign-in at the broker is over.',
                next: 'reconnect_broker',
            },
            !isTraded && {
                code: null,
                message: `The broker does not trade ${strategy.asset_class}.`,
                next: 'check_asset_support',
            },
        ].filter(one => one !== false)
        const ready = problems.length === 0

        return {
            ready,
            blockers: problems.map(({ code, message }) => ({ code, message })),
            warnings: [],
            connection_id: account.login.id,
            connection_account_id: account.id,
            sizing: subscription.trade_configuration.quantity,
            asset_support: {
                asset_class: strategy.asset_class,
                connection_supports: isTraded,
                connection_asset_classes: Object.keys(
                    infoOf(account).orderTypes,
                ),
            },
            market_hours: marketHoursOf(strategy.tickers[0] ?? ''),
            live_account: ready
                ? { buying_power: account.broker.account().buying_power.stock }
                : null,
            next: ready
                ? ['set_subscription_live']
                : problems.map(({ next }) => next),
        }
    }

    function rollover(call: Call) {
        const id = call.query.get('subscription_id')
        const asked =
            id === null
                ? subscriptions
                : [only(subscriptionOf(id), 'subscription')]
        const names = new Set(asked.flatMap(({ tickers }) => tickers))

        return {
            tickers: [...names].map(ticker => {
                const root = LISTINGS.find(
                    ({ symbol, contract }) =>
                        contract !== undefined &&
                        ticker.startsWith(symbol) &&
                        /^([HMUZ]\d{4})?$/.test(ticker.slice(symbol.length)),
                )
                const isStale =
                    root !== undefined &&
                    ![root.symbol, root.contract, root.nextContract].includes(
                        ticker,
                    )

                return {
                    ticker,
                    stale: isStale,
                    current_front_month: root?.contract ?? null,
                    next_front_month: root?.nextContract ?? null,
                    recent_rollovers: [],
                    recommendation: isStale
                        ? `Trade ${root.contract} instead.`
                        : null,
                }
            }),
        }
    }

    // ------------------------------------------------------------------------------------------------------------ signals

    const expectedOf = (payload: Payload) => ({
        ticker: payload.ticker ?? null,
        action: payload.action ?? null,
        sentiment: payload.sentiment ?? null,
        order_type: payload.orderType ?? null,
        quantity: payload.quantity ?? null,
        quantity_type: payload.quantityType ?? null,
        limit_price: payload.limitPrice ?? null,
        stop_price: payload.stopPrice ?? null,
        take_profit: payload.takeProfit ?? null,
        stop_loss: payload.stopLoss ?? null,
    })
    const payloadIn = (call: Call): Payload => {
        const { payload } = call.body
        if (typeof payload !== 'object' || payload === null) {
            throw invalid('payload', 'It must be the fields of a signal.')
        }

        return payload as Payload
    }

    function submit(call: Call) {
        const payload = payloadIn(call)
        const strategy = only(strategyOf(call.body.strategy_id), 'strategy')
        const problem = problemOfSignal(payload, strategy)
        const plans =
            problem === null ? automation.plansOf(strategy, payload) : []
        const modes = plans.map(one => one.subscription_mode)
        call.needsSides(modes.length === 0 ? ['paper'] : modes)
        const about = {
            expected: expectedOf(payload),
            market_hours: marketHoursOf(String(payload.ticker)),
        }

        return call.answer(
            {
                valid: problem === null,
                errors: problem === null ? [] : [problem],
                payload,
                plan:
                    problem === null
                        ? {
                              would_submit: payload,
                              strategy_id: strategy.id,
                              strategy_name: strategy.name,
                              subscription_modes: [...new Set(modes)],
                              verification: {
                                  confirmed: false,
                                  status: 'not_submitted',
                              },
                              ...about,
                              subscriptions: plans,
                              subscriptions_total: plans.length,
                              truncated: false,
                              subscribers_reached: 0,
                              test: payload.test === true,
                          }
                        : null,
            },
            () => {
                if (problem !== null) {
                    throw new Problem(
                        422,
                        'invalid_payload',
                        problem.description,
                        { extra: { errors: [problem] } },
                    )
                }
                const signal = automation.take(strategy, payload, 'api')

                return {
                    signal,
                    signal_id: signal.id,
                    verification: {
                        confirmed: false,
                        status: 'pending_broker_confirmation',
                    },
                    ...about,
                }
            },
        )
    }

    function build(call: Call) {
        const payload = payloadIn(call)
        const { strategy_id: id, source } = call.body
        const strategy =
            typeof id === 'string'
                ? only(strategyOf(id), 'strategy')
                : undefined
        const problem =
            strategy === undefined ? null : problemOfSignal(payload, strategy)
        const isGeneric = source === 'generic'

        return {
            payload,
            alert_message: JSON.stringify(
                isGeneric
                    ? payload
                    : {
                          ...payload,
                          ticker: '{{ticker}}',
                          signalPrice: '{{close}}',
                          time: '{{timenow}}',
                      },
                null,
                2,
            ),
            valid: problem === null,
            errors: problem === null ? [] : [problem],
        }
    }

    // ------------------------------------------------------------------------------------------------------------- trades

    /** A trade whose state allows what is asked. */
    function tradeFor(
        call: Call,
        allows: (trade: Trade) => boolean,
        what: string,
    ): Trade {
        const trade = only(
            trades.find(one => one.id === call.id),
            'trade',
        )
        call.needsSides([trade.mode])
        if (!allows(trade)) {
            throw new Problem(
                409,
                'trade_action_not_allowed',
                `A trade that is ${trade.status} cannot be ${what}.`,
            )
        }

        return trade
    }

    const acting = (
        call: Call,
        trade: Trade,
        status: string,
        act: () => Trade,
    ) =>
        call.answer({ trade: { ...automation.tradeNow(trade), status } }, () =>
            automation.tradeNow(act()),
        )
    const isWaiting = ({ status, auto_submit }: Trade) =>
        status === 'new' && !auto_submit

    function updateTrade(call: Call) {
        const trade = tradeFor(
            call,
            ({ status }) => status === 'new',
            'changed',
        )
        checkFields(call.body, OF_TRADE)
        const next = {
            ...trade,
            trade_configuration: configured(
                trade.trade_configuration,
                call.body,
            ),
        }

        return call.answer(
            { trade: next, changed: changedIn(trade, next) },
            () => Object.assign(trade, next, { updated_at: moment() }),
        )
    }

    const signalStrategy = (webhook: string) =>
        strategies.find(one => one.webhook.id === webhook)?.id

    return {
        listStrategies: call =>
            pageOf(
                fitting(ordered(strategies, call), call.query, {
                    owned: same('owned'),
                    name: holds('name'),
                    symbol: (one, wanted) => one.tickers.includes(wanted),
                    webhook_id: (one, wanted) => one.webhook.id === wanted,
                    allow_any_ticker: same('allow_any_ticker'),
                    asset_class: same('asset_class'),
                    enabled: same('enabled'),
                    visibility: (one, wanted) =>
                        one.published === (wanted === 'unlisted'),
                }),
                call.query,
            ),
        getStrategy: call => only(strategyOf(call.id), 'strategy'),
        createStrategy,
        updateStrategy,
        deleteStrategy: call => {
            const strategy = ownStrategy(call)
            const { would, remove } = removing(call, [strategy])

            return call.answer({ would_delete: would }, () => {
                remove()

                return { id: strategy.id, deleted: true }
            })
        },
        deleteStrategies: call => {
            const { found, not_found } = sorted(call.ids(), strategyOf)
            const { would, remove } = removing(call, found)

            return call.answer({ would_delete: would, not_found }, () => {
                remove()

                return { succeeded: found.map(({ id }) => id), not_found }
            })
        },
        enableStrategies: call =>
            toggleMany(call, strategyOf, { isOn: true, modes: modesOf }),
        disableStrategies: call =>
            toggleMany(call, strategyOf, { isOn: false, modes: modesOf }),
        enableStrategy: call => {
            const one = ownStrategy(call)

            return toggleOne(call, one, { isOn: true, modes: modesOf([one]) })
        },
        disableStrategy: call => {
            const one = ownStrategy(call)

            return toggleOne(call, one, { isOn: false, modes: modesOf([one]) })
        },
        getStrategyWebhook: call => {
            const strategy = ownStrategy(call)
            call.needsSides(modesOf([strategy]))

            return {
                webhook_id: strategy.webhook.id,
                url: automation.webhookUrl(strategy),
            }
        },
        rotateStrategyWebhook: call => {
            const strategy = ownStrategy(call)
            call.needsSides(modesOf([strategy]))
            const { id } = strategy.webhook

            return call.answer({ webhook_id: id }, () => {
                automation.secrets.set(id, randomUUID())

                return {
                    webhook_id: id,
                    url: automation.webhookUrl(strategy),
                }
            })
        },
        listStrategyAccess: call =>
            pageOf(accessTo(ownStrategy(call)), call.query),
        grantStrategyAccess: grant,
        deleteStrategyAccesses: revoke,

        listSubscriptions: call =>
            pageOf(
                fitting(ordered(subscriptions, call).map(bodyOf), call.query, {
                    name: holds('name'),
                    connection_account_id: same('connection_account_id'),
                    mode: same('mode'),
                    strategy_id: same('strategy_id'),
                    symbol: (one, wanted) => one.tickers.includes(wanted),
                    owned: (one, wanted) =>
                        String(strategyOf(one.strategy_id)?.owned) === wanted,
                    asset_class: same('asset_class'),
                    allow_any_ticker: same('allow_any_ticker'),
                    enabled: same('enabled'),
                }),
                call.query,
            ),
        getSubscription: call =>
            bodyOf(only(subscriptionOf(call.id), 'subscription')),
        createSubscription,
        updateSubscription,
        enableSubscriptions: call =>
            toggleMany(call, subscriptionOf, { isOn: true, modes: modesIn }),
        disableSubscriptions: call =>
            toggleMany(call, subscriptionOf, { isOn: false, modes: modesIn }),
        enableSubscription: call => {
            const one = only(subscriptionOf(call.id), 'subscription')

            return toggleOne(call, one, { isOn: true, modes: [one.mode] })
        },
        disableSubscription: call => {
            const one = only(subscriptionOf(call.id), 'subscription')

            return toggleOne(call, one, { isOn: false, modes: [one.mode] })
        },
        deleteSubscription: call => {
            const one = only(subscriptionOf(call.id), 'subscription')
            call.needsSides([one.mode])

            return call.answer({ would_delete: [toDelete(one)] }, () => {
                keep(subscriptions, other => other !== one)

                return { id: one.id, deleted: true }
            })
        },
        deleteSubscriptions: call => {
            const { found, not_found } = sorted(call.ids(), subscriptionOf)
            call.needsSides(modesIn(found))

            return call.answer(
                { would_delete: found.map(toDelete), not_found },
                () => {
                    keep(subscriptions, one => !found.includes(one))

                    return { succeeded: found.map(({ id }) => id), not_found }
                },
            )
        },
        checkSubscriptionLiveReadiness: readiness,
        checkSubscriptionTickerRollover: rollover,

        listSignals: call => {
            const isInTime = isAsked(call.query)

            return pageOf(
                fitting(
                    signals.filter(one => isInTime(one.created_at)),
                    call.query,
                    {
                        strategy_id: (one, wanted) =>
                            signalStrategy(one.webhook_id) === wanted,
                        webhook_id: same('webhook_id'),
                        symbol: same('symbol'),
                        status: same('status'),
                        asset_class: (one, wanted) =>
                            listingOf(one.symbol ?? '')?.assetClass === wanted,
                    },
                ),
                call.query,
            )
        },
        getSignal: call =>
            only(
                signals.find(one => one.id === call.id),
                'signal',
            ),
        submitSignal: submit,
        buildSignal: build,

        listTrades: call => {
            const isInTime = isAsked(call.query)

            return pageOf(
                fitting(
                    trades.filter(one => isInTime(one.created_at)),
                    call.query,
                    {
                        id: same('id'),
                        connection_account_id: same('connection_account_id'),
                        mode: same('mode'),
                        strategy_id: (one, wanted) =>
                            subscriptionOf(one.subscription_id)?.strategy_id ===
                            wanted,
                        subscription_id: same('subscription_id'),
                        signal_id: same('signal_id'),
                        symbol: same('symbol'),
                        status: same('status'),
                        asset_class: same('asset_class'),
                    },
                ).map(one => automation.tradeNow(one)),
                call.query,
            )
        },
        getTrade: call =>
            automation.tradeNow(
                only(
                    trades.find(one => one.id === call.id),
                    'trade',
                ),
            ),
        updateTrade,
        approveTrade: call => {
            const trade = tradeFor(call, isWaiting, 'approved')

            return acting(call, trade, 'approved', () => {
                automation.run(trade)

                return trade
            })
        },
        rejectTrade: call => {
            const trade = tradeFor(
                call,
                one => isWaiting(one) || one.status === 'delayed',
                'rejected',
            )

            return acting(call, trade, 'rejected_by_user', () => {
                automation.finish(trade, 'rejected_by_user')

                return trade
            })
        },
        retryTrade: call => {
            const trade = tradeFor(
                call,
                ({ status }) =>
                    [
                        'ignored',
                        'rejected',
                        'rejected_by_user',
                        'failed',
                    ].includes(status),
                'sent again',
            )

            return acting(call, trade, 'new', () =>
                only(automation.retry(trade), 'subscription'),
            )
        },
        unqueueTrade: call => {
            const trade = tradeFor(
                call,
                ({ status }) => status === 'queued',
                'taken from the queue',
            )

            return acting(call, trade, 'new', () => {
                trade.auto_submit = false
                automation.finish(trade, 'new')

                return trade
            })
        },
        markTradeRead: call => {
            const trade = only(
                trades.find(one => one.id === call.id),
                'trade',
            )

            return call.answer(
                { trade: { ...automation.tradeNow(trade), reviewed: true } },
                () =>
                    automation.tradeNow(
                        Object.assign(trade, { reviewed: true }),
                    ),
            )
        },
    } satisfies Partial<Handlers<OperationId>>
}
