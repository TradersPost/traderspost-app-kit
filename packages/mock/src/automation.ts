// The strategies, who trades them in which account, and what came of each signal: a signal makes a trade for every subscription, and a trade sends orders
// to the broker of its account.
import { randomUUID } from 'node:crypto'
import { infoOf, lockOf, type StreamedAccount } from './accounts.ts'
import { type MockOrder, Refused, type Rules } from './broker.ts'
import { isTrading, listingOf, now, priceAt } from './market.ts'
import { CONFIGURATION, type Configuration, configured } from './settings.ts'

const AN_HOUR = 3_600_000
const SYMBOL = 'AAPL'

/** A strategy to start with. */
export interface StartStrategy {
    name: string
    tickers: string[]
    /** Of what it trades when it is left out. */
    assetClass?: string
    style?: 'systematic' | 'discretionary'
    description?: string
    isOff?: boolean
    /** It is of somebody else, who shared it. */
    isShared?: boolean
    /** As `POST /v1/strategies` takes them. */
    settings?: Record<string, unknown>
    /** Who trades it: the place of the account among those of the mock. */
    subscriptions?: {
        account: number
        /** Its trades wait until a person approves them. */
        isManual?: boolean
        isOff?: boolean
    }[]
    signals?: StartSignal[]
    /** Who it is shared with. */
    sharedWith?: string[]
}

/** A signal from before the mock started. */
export interface StartSignal {
    hoursAgo: number
    action: string
    ticker?: string
    sentBy?: string
    /** What became of the trade of each subscription. `submitted` when it is left out. */
    trade?: string
    /** Why the trade or the signal failed. */
    code?: string
    message?: string
    /** The signal itself was refused, so that there is no trade. */
    isRefused?: boolean
}

/** One strategy for the first account that can trade it, the paper ones first, and the trade of its last signal. */
export const DEFAULT_STRATEGY: StartStrategy = {
    name: 'Apple breakout',
    tickers: [SYMBOL],
    signals: [{ hoursAgo: 1, action: 'buy', sentBy: 'trading_view' }],
}

export interface Strategy {
    id: string
    owned: boolean
    name: string
    description: string | null
    style: string
    asset_class: string
    enabled: boolean
    published: boolean
    defaults: boolean
    allow_auto_submit: boolean
    allow_live_trading: boolean
    allow_any_ticker: boolean
    tickers: string[]
    allow_batch_signals: boolean
    trade_locking_enabled: boolean
    webhook: Webhook
    trade_configuration: Configuration
    created_at: string
    updated_at: string
    app_url: string
}

interface Webhook {
    id: string
    name: string
    asset_class: string
    enabled: boolean
    allow_any_ticker: boolean
    allowed_sender: string
    limit_to_ip_addresses: string[]
    tickers: string[]
    created_at: string
    updated_at: string
}

export interface Subscription {
    id: string
    name: string
    strategy_id: string
    connection_account_id: string
    enabled: boolean
    paused: boolean
    auto_submit: boolean
    mode: string
    allow_any_ticker: boolean
    tickers: string[]
    asset_class: string
    trade_configuration: Configuration
    dropped_exit_legs: string[]
    warnings: string[]
    created_at: string
    updated_at: string
    app_url: string
}

export interface Signal {
    id: string
    webhook_id: string
    strategy_name: string
    symbol: string | null
    action: string | null
    payload: Record<string, unknown>
    status: string
    received_at: string
    created_at: string
    [field: string]: unknown
}

export interface Trade {
    id: string
    subscription_id: string
    signal_id: string | null
    connection_account_id: string
    broker_entry_order_id: string | null
    broker_exit_order_id: string | null
    symbol: string
    asset_class: string
    status: string
    action: string
    mode: string
    auto_submit: boolean
    reviewed: boolean
    failure_code: string | null
    failure_explanation: string | null
    rejected_message: string | null
    ignored_code: string | null
    ignored_message: string | null
    plan_message_codes: string[]
    plan_messages: string[]
    entry_order: TradeOrder | null
    exit_order: TradeOrder | null
    trade_configuration: Configuration
    created_at: string
    updated_at: string
    app_url: string
}

type TradeOrder = Pick<
    MockOrder,
    | 'symbol'
    | 'side'
    | 'type'
    | 'status'
    | 'quantity'
    | 'filled_quantity'
    | 'limit_price'
    | 'stop_price'
    | 'average_fill_price'
    | 'filled_at'
> & { id: string }

/** What a signal leads to in one account: the orders to send, or why there are none. */
interface Plan {
    orders: { way: 'entry' | 'exit'; input: Record<string, unknown> }[]
    act?: () => void
    refusal?: { code: string; message: string }
}

export type Payload = Record<string, unknown>

/** Tells the streams of what happened. */
export interface Told {
    signal: (signal: Signal, event: string) => void
    trade: (trade: Trade, strategy: string, event: string) => void
}

const ACTIONS = [
    'buy',
    'sell',
    'add',
    'resize',
    'exit',
    'flatten',
    'reverse',
    'breakeven',
    'cancel',
]

/** What is wrong with a signal, or null. */
export const problemOfSignal = (
    { ticker, action }: Payload,
    { tickers, allow_any_ticker: isAny }: Strategy,
) =>
    !tickers.includes(String(ticker)) &&
    !(isAny && listingOf(String(ticker)) !== undefined)
        ? {
              code: 'invalid-ticker',
              title: 'Invalid ticker',
              description: `The strategy does not trade ${ticker}.`,
          }
        : !ACTIONS.includes(String(action))
          ? {
                code: 'invalid-action',
                title: 'Invalid action',
                description: `There is no action "${action}".`,
            }
          : null

/** A future is traded by its contract. */
const tradedAs = (ticker: unknown): string =>
    listingOf(String(ticker))?.contract ?? String(ticker)

const textOf = (value: unknown): string | null =>
    value === undefined || value === null ? null : String(value)

const tradeOrder = (order: MockOrder): TradeOrder => ({
    id: order.id ?? '',
    symbol: order.symbol,
    side: order.side,
    type: order.type,
    status: order.status,
    quantity: order.quantity,
    filled_quantity: order.filled_quantity,
    limit_price: order.limit_price,
    stop_price: order.stop_price,
    average_fill_price: order.average_fill_price,
    filled_at: order.filled_at,
})

export class Automation {
    readonly strategies: Strategy[] = []
    readonly subscriptions: Subscription[] = []
    /** The newest first, as the trades. */
    readonly signals: Signal[] = []
    readonly trades: Trade[] = []
    /** The last part of the address of each webhook, which nobody else may know. */
    readonly secrets = new Map<string, string>()
    /** Who each strategy is shared with. */
    readonly access = new Map<string, { id: string; account_name: string }[]>()
    /** The orders of the trades, to tell how they stand now. */
    #orders = new Map<string, MockOrder>()
    #accounts: StreamedAccount[]
    #url: string
    #rules: Rules
    #told: Told

    constructor({
        accounts,
        strategies,
        url,
        rules,
        told,
    }: {
        accounts: StreamedAccount[]
        strategies: readonly StartStrategy[]
        url: string
        rules: Rules
        told: Told
    }) {
        this.#accounts = accounts
        this.#url = url
        this.#rules = rules
        this.#told = told
        for (const strategy of strategies) {
            this.#start(strategy)
        }
        this.signals.sort((a, b) => b.created_at.localeCompare(a.created_at))
        this.trades.sort((a, b) => b.created_at.localeCompare(a.created_at))
    }

    // ------------------------------------------------------------------------------------------------------ what there is

    /** A strategy that is not in the list yet. */
    strategy(
        name: string,
        { assetClass, at }: { assetClass: string; at: string },
        ids: [id: string, webhook: string] = [randomUUID(), randomUUID()],
    ): Strategy {
        const [id, webhook] = ids

        return {
            id,
            owned: true,
            name,
            description: null,
            style: 'systematic',
            asset_class: assetClass,
            enabled: true,
            published: false,
            defaults: true,
            allow_auto_submit: true,
            allow_live_trading: true,
            allow_any_ticker: false,
            tickers: [],
            allow_batch_signals: false,
            trade_locking_enabled: true,
            webhook: {
                id: webhook,
                name,
                asset_class: assetClass,
                enabled: true,
                allow_any_ticker: false,
                allowed_sender: 'any',
                limit_to_ip_addresses: [],
                tickers: [],
                created_at: at,
                updated_at: at,
            },
            trade_configuration: CONFIGURATION,
            created_at: at,
            updated_at: at,
            app_url: `${this.#url}/strategies/${id}`,
        }
    }

    subscription(
        strategy: Strategy,
        account: StreamedAccount,
        at: string,
        id: string = randomUUID(),
    ): Subscription {
        return {
            id,
            name: `${strategy.name} in ${account.name}`,
            strategy_id: strategy.id,
            connection_account_id: account.id,
            enabled: true,
            paused: false,
            auto_submit: true,
            mode: account.mode,
            allow_any_ticker: strategy.allow_any_ticker,
            tickers: strategy.tickers,
            asset_class: strategy.asset_class,
            trade_configuration: strategy.trade_configuration,
            dropped_exit_legs: this.droppedExits(
                strategy.trade_configuration,
                strategy.asset_class,
                account,
            ),
            warnings: [],
            created_at: at,
            updated_at: at,
            app_url: `${this.#url}/subscriptions/${id}`,
        }
    }

    /** The exits that the broker of an account cannot take with an entry. */
    droppedExits(
        { take_profit, stop_loss }: Configuration,
        assetClass: string,
        account: StreamedAccount,
    ): string[] {
        return infoOf(account).brackets.includes(assetClass)
            ? []
            : [
                  ...(take_profit.type === null ? [] : ['take_profit']),
                  ...(stop_loss.type === null ? [] : ['stop_loss']),
              ]
    }

    webhookUrl({ webhook: { id } }: Strategy): string {
        return `${this.#url}/webhook/${id}/${this.secrets.get(id) ?? 'mock'}`
    }

    /** A trade with its orders as they are now. */
    tradeNow(trade: Trade): Trade {
        const order = (id: string | null, before: TradeOrder | null) => {
            const found = this.#orders.get(id ?? '')

            return found === undefined ? before : tradeOrder(found)
        }

        return {
            ...trade,
            entry_order: order(trade.broker_entry_order_id, trade.entry_order),
            exit_order: order(trade.broker_exit_order_id, trade.exit_order),
        }
    }

    accountOf({ connection_account_id: id }: Subscription) {
        return this.#accounts.find(one => one.id === id)
    }

    /** What is left when accounts are gone. */
    forget(ids: readonly string[]): void {
        const isGone = (one: { connection_account_id: string }) =>
            ids.includes(one.connection_account_id)
        keep(this.subscriptions, one => !isGone(one))
        keep(this.trades, one => !isGone(one))
    }

    // ----------------------------------------------------------------------------------------------------------- signals

    /** What a signal would do in each subscription. */
    plansOf(strategy: Strategy, payload: Payload) {
        return this.#subscribed(strategy).map(subscription => {
            const plan = this.#plan(subscription, payload)
            const { refusal } = plan

            return {
                subscription_id: subscription.id,
                subscription_mode: subscription.mode,
                auto_submit: subscription.auto_submit,
                signal: payload,
                errors: [],
                no_trade_reason: refusal?.message ?? null,
                messages: [],
            }
        })
    }

    /** Takes a signal, and trades it in every account that follows the strategy. */
    take(strategy: Strategy, payload: Payload, sentBy: string): Signal {
        const problem = problemOfSignal(payload, strategy)
        const signal = this.#signalOf(strategy, payload, {
            at: now(),
            sentBy,
            ...(problem !== null && {
                code: problem.code,
                title: problem.title,
                message: problem.description,
            }),
        })
        this.signals.unshift(signal)
        this.#told.signal(signal, problem === null ? 'created' : 'failed')
        if (problem === null && strategy.enabled) {
            for (const subscription of this.#subscribed(strategy)) {
                this.#open(subscription, signal)
            }
        }

        return signal
    }

    /** A signal that was not even looked at, as its address was wrong. */
    refuse(strategy: Strategy, payload: Payload): Signal {
        const signal = this.#signalOf(strategy, payload, {
            at: now(),
            sentBy: 'trading_view',
            code: 'invalid_password',
            title: 'Invalid password',
            message: 'The address of the webhook is not right.',
        })
        this.signals.unshift(signal)
        this.#told.signal(signal, 'failed')

        return signal
    }

    #subscribed({ id }: Strategy): Subscription[] {
        return this.subscriptions.filter(
            one =>
                one.strategy_id === id &&
                one.enabled &&
                this.accountOf(one)?.isOn === true,
        )
    }

    // ------------------------------------------------------------------------------------------------------------ trades

    #open(subscription: Subscription, signal: Signal): Trade {
        const at = new Date(now()).toISOString()
        const trade = this.#tradeOf(subscription, signal, at)
        this.trades.unshift(trade)
        if (subscription.auto_submit) {
            this.run(trade)
        }

        return trade
    }

    /** The same signal once more, as a new trade. */
    retry(trade: Trade): Trade | undefined {
        const subscription = this.subscriptions.find(
            one => one.id === trade.subscription_id,
        )
        const signal = this.signals.find(one => one.id === trade.signal_id)

        return subscription === undefined || signal === undefined
            ? undefined
            : this.#open(subscription, signal)
    }

    /** Sends the orders of a trade, or keeps it until the market opens. */
    run(trade: Trade): void {
        const subscription = this.subscriptions.find(
            one => one.id === trade.subscription_id,
        )
        const signal = this.signals.find(one => one.id === trade.signal_id)
        const account =
            subscription === undefined
                ? undefined
                : this.accountOf(subscription)
        if (subscription === undefined || account === undefined) {
            this.finish(trade, 'failed', {
                failure_code: 'subscription-gone',
                failure_explanation: 'The subscription is not there any more.',
            })

            return
        }
        // A trade can have been changed while it waited.
        const { trade_configuration } = trade
        const plan = this.#plan(
            { ...subscription, trade_configuration },
            signal?.payload ?? {},
        )
        const { refusal } = plan
        if (refusal !== undefined) {
            this.finish(trade, 'rejected', {
                rejected_message: refusal.message,
                plan_message_codes: [refusal.code],
                plan_messages: [refusal.message],
            })

            return
        }
        const listing = listingOf(trade.symbol)
        if (
            this.#rules.keepsHours &&
            listing !== undefined &&
            !isTrading(listing)
        ) {
            this.finish(trade, 'queued')

            return
        }
        try {
            plan.act?.()
            for (const { way, input } of plan.orders) {
                const order = account.broker.send(input)
                this.#orders.set(order.id ?? '', order)
                trade[`broker_${way}_order_id`] = order.id
                trade[`${way}_order`] = tradeOrder(order)
            }
            this.finish(trade, 'submitted')
        } catch (error) {
            if (!(error instanceof Refused)) {
                throw error
            }
            this.finish(trade, 'failed', {
                failure_code: 'broker-rejected-order',
                failure_explanation: error.message,
            })
        }
    }

    /** Sends what waited for the market to open. */
    tick(): void {
        for (const trade of this.trades.filter(
            one => one.status === 'queued',
        )) {
            const listing = listingOf(trade.symbol)
            if (
                listing !== undefined &&
                (!this.#rules.keepsHours || isTrading(listing))
            ) {
                this.run(trade)
            }
        }
    }

    /** Brings a trade to another state, and tells of it. */
    finish(trade: Trade, status: string, more: Partial<Trade> = {}): void {
        Object.assign(trade, {
            status,
            updated_at: new Date(now()).toISOString(),
            ...more,
        })
        const strategy = this.subscriptions.find(
            one => one.id === trade.subscription_id,
        )?.strategy_id
        this.#told.trade(trade, strategy ?? '', status)
    }

    /** Turns a signal into orders, from what the account has. */
    #plan(subscription: Subscription, payload: Payload): Plan {
        const account = this.accountOf(subscription)
        const symbol = tradedAs(payload.ticker)
        const refused = (code: string, message: string): Plan => ({
            orders: [],
            refusal: { code, message },
        })
        if (account === undefined) {
            return refused('no-account', 'The account is not there any more.')
        }
        const { broker } = account
        const { trade_configuration: settings } = subscription
        const size = Number(broker.position(symbol)?.quantity ?? 0)
        const action = String(payload.action)
        const exit = (quantity = Math.abs(size)) => ({
            way: 'exit' as const,
            input: {
                symbol,
                side: size > 0 ? 'sell' : 'buy',
                order_type: 'market',
                quantity: String(quantity),
            },
        })
        const entry = (side: 'buy' | 'sell') => ({
            way: 'entry' as const,
            input: this.#entryOf(account, settings, payload, side),
        })
        if (action === 'cancel') {
            return {
                orders: [],
                act: () => {
                    for (const order of broker.orders({
                        isOnlyOpen: true,
                        symbols: [symbol],
                    })) {
                        broker.cancel(order)
                    }
                },
            }
        }
        const isEntering = ['buy', 'sell'].includes(action)
        if (!isEntering && size === 0) {
            return refused(
                'no-open-position',
                `There is no open position in ${symbol}.`,
            )
        }
        if (['exit', 'flatten'].includes(action)) {
            return { orders: [exit()] }
        }
        if (action === 'breakeven') {
            return {
                orders: [],
                act: () => {
                    const stop = broker
                        .orders({ isOnlyOpen: true, symbols: [symbol] })
                        .flatMap(order => [order, ...order.legs])
                        .find(
                            ({ type, status }) =>
                                type === 'stop' && status === 'new',
                        )
                    const at = broker.position(symbol)?.average_entry_price
                    if (stop !== undefined && at !== undefined) {
                        broker.modify(stop, { stop_price: at })
                    }
                },
            }
        }
        if (action === 'resize') {
            const change = Number(payload.quantity ?? 0) - Math.abs(size)

            return change === 0
                ? refused('no-change', 'The position has that size already.')
                : change < 0
                  ? { orders: [exit(-change)] }
                  : {
                        orders: [
                            {
                                way: 'entry',
                                input: {
                                    ...exit(change).input,
                                    side: size > 0 ? 'buy' : 'sell',
                                },
                            },
                        ],
                    }
        }
        const side = isEntering
            ? (action as 'buy' | 'sell')
            : size > 0 === (action === 'add')
              ? 'buy'
              : 'sell'
        const isSame = size !== 0 && size > 0 === (side === 'buy')
        if (isSame && isEntering && settings.allow_add_to_position !== true) {
            return refused(
                'position-already-open',
                `There is an open position in ${symbol} already.`,
            )
        }
        const canOpen = !['long', 'short'].includes(settings.sides)
            ? true
            : (settings.sides === 'long') === (side === 'buy')
        const isHeldOnly =
            side === 'sell' &&
            (infoOf(account).withoutShorts ?? []).includes(
                subscription.asset_class,
            )
        const isLocked = lockOf(account) !== null
        const opens = canOpen && !isHeldOnly && !isLocked
        if (size !== 0 && !isSame) {
            return {
                orders:
                    opens && settings.sides_swapping_enabled === true
                        ? [exit(), entry(side)]
                        : [exit()],
            }
        }

        if (isLocked) {
            return refused('entry-locked', 'Entries are locked in the account.')
        }

        return opens
            ? { orders: [entry(side)] }
            : refused(
                  'position-side-disabled',
                  `The subscription does not open ${side === 'buy' ? 'long' : 'short'} positions.`,
              )
    }

    #entryOf(
        account: StreamedAccount,
        settings: Configuration,
        payload: Payload,
        side: 'buy' | 'sell',
    ): Record<string, unknown> {
        const symbol = tradedAs(payload.ticker)
        const listing = listingOf(symbol)
        const price = priceAt(symbol)
        const way = side === 'buy' ? 1 : -1
        const step = Number(listing?.minMove ?? 0.01)
        const near = (wanted: number) =>
            String(Number((Math.round(wanted / step) * step).toFixed(8)))
        const isTaken = infoOf(account).brackets.includes(
            listing?.assetClass ?? '',
        )
        /** Where an exit is, from the signal or else from the settings. */
        const exitAt = (
            name: 'takeProfit' | 'stopLoss',
            { type, value }: Configuration['take_profit'],
            direction: number,
        ): string | null => {
            const given = Object(payload[name]) as Payload
            const exact = textOf(
                name === 'takeProfit' ? given.limitPrice : given.stopPrice,
            )
            const percent =
                textOf(given.percent) ?? (type === 'percent' ? value : null)
            const amount =
                textOf(given.amount) ?? (type === 'amount' ? value : null)

            return (
                exact ??
                (percent !== null
                    ? near(price * (1 + (direction * Number(percent)) / 100))
                    : amount !== null
                      ? near(price + direction * Number(amount))
                      : null)
            )
        }
        const profit = exitAt('takeProfit', settings.take_profit, way)
        const loss = exitAt('stopLoss', settings.stop_loss, -way)
        const worth = price * Number(listing?.pointValue ?? 1)
        const risk = Math.abs(price - Number(loss ?? price * 0.98))
        const equity = Number(account.broker.account().equity)
        const { type, value } = settings.quantity
        const size = Number(value ?? 1)
        const sizes: Record<string, number> = {
            fixed_quantity: size,
            amount_per_position: size / worth,
            percent_of_equity: (equity * size) / 100 / worth,
            risk_per_position: size / (risk * (worth / price)),
            risk_percent_per_position:
                (equity * size) / 100 / (risk * (worth / price)),
        }
        const wanted = Number(payload.quantity ?? sizes[type ?? ''] ?? 1)
        const isWhole = listing?.assetClass !== 'crypto'
        const quantity = isWhole
            ? Math.max(1, Math.floor(wanted))
            : Number(wanted.toFixed(6))

        return {
            symbol,
            side,
            order_type: payload.orderType ?? 'market',
            quantity: String(quantity),
            limit_price: payload.limitPrice,
            stop_price: payload.stopPrice,
            ...(isTaken &&
                profit !== null && { take_profit: { limit_price: profit } }),
            ...(isTaken &&
                loss !== null && { stop_loss: { stop_price: loss } }),
        }
    }

    // ----------------------------------------------------------------------------------------------- what it starts with

    #start(start: StartStrategy): void {
        const number = this.strategies.length
        const first = number === 0
        const idOf = (kind: number, count: number) =>
            `00000000-0000-4000-a00${first ? 0 : kind}-${String(first ? kind : number * 1_000 + count).padStart(12, '0')}`
        const made = now() - 30 * 24 * AN_HOUR
        const at = new Date(made).toISOString()
        const [symbol = SYMBOL] = start.tickers
        const assetClass =
            start.assetClass ?? listingOf(symbol)?.assetClass ?? 'us_equity'
        const strategy = this.strategy(start.name, { assetClass, at }, [
            idOf(1, 1),
            idOf(2, 1),
        ])
        Object.assign(strategy, {
            owned: start.isShared !== true,
            description: start.description ?? null,
            style: start.style ?? 'systematic',
            enabled: start.isOff !== true,
            tickers: start.tickers,
            trade_configuration: configured(
                CONFIGURATION,
                start.settings ?? {},
            ),
        })
        strategy.webhook.tickers = start.tickers
        this.strategies.push(strategy)
        this.access.set(
            strategy.id,
            (start.sharedWith ?? []).map((name, i) => ({
                id: idOf(6, i + 1),
                account_name: name,
            })),
        )
        const subscribed =
            start.subscriptions?.map(one => ({
                ...one,
                account: this.#accounts[one.account],
            })) ?? this.#usual(assetClass)
        const subscriptions = subscribed.flatMap(
            ({ account, isManual, isOff }, i) =>
                account === undefined
                    ? []
                    : [
                          {
                              ...this.subscription(
                                  strategy,
                                  account,
                                  at,
                                  idOf(3, i + 1),
                              ),
                              auto_submit: isManual !== true,
                              enabled: isOff !== true,
                          },
                      ],
        )
        this.subscriptions.push(...subscriptions)
        // Without anybody who trades it there is no trade, and no signal to show.
        const signals =
            start.subscriptions === undefined && subscriptions.length === 0
                ? []
                : (start.signals ?? [])
        for (const [i, one] of signals.entries()) {
            this.#past(strategy, subscriptions, one, kind =>
                idOf(kind, 100 * i + 1),
            )
        }
    }

    /** The first paper account that can trade something, or else the first with real money. */
    #usual(assetClass: string): {
        account: StreamedAccount | undefined
        isManual?: boolean
        isOff?: boolean
    }[] {
        const able = this.#accounts.filter(
            one => assetClass in infoOf(one).orderTypes,
        )

        return [
            {
                account: able.find(({ mode }) => mode === 'paper') ?? able[0],
            },
        ]
    }

    /** A signal from before the mock started, with what became of it. */
    #past(
        strategy: Strategy,
        subscriptions: Subscription[],
        start: StartSignal,
        idOf: (kind: number) => string,
    ): void {
        const sent = now() - start.hoursAgo * AN_HOUR
        const ticker = start.ticker ?? strategy.tickers[0] ?? SYMBOL
        const signal = {
            ...this.#signalOf(
                strategy,
                { ticker, action: start.action },
                {
                    at: sent,
                    sentBy: start.sentBy ?? 'trading_view',
                    ...(start.isRefused && {
                        code: start.code ?? 'invalid-ticker',
                        title: 'Signal refused',
                        message: start.message ?? 'The signal is not valid.',
                    }),
                },
                idOf(4),
            ),
        }
        this.signals.push(signal)
        if (start.isRefused) {
            return
        }
        for (const [i, subscription] of subscriptions.entries()) {
            const at = (offset: number) => new Date(sent + offset).toISOString()
            const id = `${idOf(5).slice(0, -2)}${String(Number(idOf(5).slice(-2)) + i).padStart(2, '0')}`
            const status = start.trade ?? 'submitted'
            const isSent = status === 'submitted'
            const order = {
                id: `mock-strategy-${Number(id.slice(-12)) === 5 ? 1 : Number(id.slice(-12))}`,
                symbol: ticker,
                side: ['sell', 'exit'].includes(start.action)
                    ? ('sell' as const)
                    : ('buy' as const),
                type: 'market',
                status: 'filled',
                quantity: '10',
                filled_quantity: '10',
                limit_price: null,
                stop_price: null,
                average_fill_price: String(priceAt(ticker, sent)),
                filled_at: at(900),
            }
            const isExit = start.action === 'exit'
            this.trades.push({
                ...this.#tradeOf(subscription, signal, at(200), id),
                status,
                updated_at: at(900),
                ...(isSent && {
                    broker_entry_order_id: isExit ? null : order.id,
                    broker_exit_order_id: isExit ? order.id : null,
                    entry_order: isExit ? null : order,
                    exit_order: isExit ? order : null,
                }),
                ...(status === 'failed' && {
                    failure_code: start.code ?? 'broker-rejected-order',
                    failure_explanation:
                        start.message ?? 'The broker did not take the order.',
                }),
                ...(status === 'rejected' && {
                    rejected_message:
                        start.message ?? 'There is no open position.',
                    plan_message_codes: [start.code ?? 'no-open-position'],
                    plan_messages: [
                        start.message ?? 'There is no open position.',
                    ],
                }),
                ...(status === 'ignored' && {
                    ignored_code: start.code ?? 'outside-trading-window',
                    ignored_message:
                        start.message ??
                        'The signal came outside of the trading windows.',
                }),
            })
        }
    }

    #signalOf(
        strategy: Strategy,
        payload: Payload,
        {
            at,
            sentBy,
            code = null,
            title = null,
            message = null,
        }: {
            at: number
            sentBy: string
            code?: string | null
            title?: string | null
            message?: string | null
        },
        id: string = randomUUID(),
    ): Signal {
        const received = new Date(at).toISOString()

        return {
            id,
            webhook_id: strategy.webhook.id,
            strategy_name: strategy.name,
            symbol: textOf(payload.ticker),
            action: ACTIONS.includes(String(payload.action))
                ? String(payload.action)
                : null,
            sentiment: textOf(payload.sentiment),
            payload,
            status: code === null ? 'success' : 'failed',
            message,
            message_code: code,
            message_title: title,
            payload_description: null,
            user_agent: '',
            sent_by: sentBy,
            ip: null,
            handled_at: new Date(at + 400).toISOString(),
            sent_at: null,
            received_at: received,
            duration_ms: 400,
            created_at: received,
            app_url: `${this.#url}/signals/${id}`,
        }
    }

    #tradeOf(
        subscription: Subscription,
        { id: signal, symbol, action }: Signal,
        at: string,
        id: string = randomUUID(),
    ): Trade {
        return {
            id,
            subscription_id: subscription.id,
            signal_id: signal,
            connection_account_id: subscription.connection_account_id,
            broker_entry_order_id: null,
            broker_exit_order_id: null,
            symbol: symbol ?? '',
            asset_class: subscription.asset_class,
            status: 'new',
            action: action ?? 'buy',
            mode: subscription.mode,
            auto_submit: subscription.auto_submit,
            reviewed: false,
            failure_code: null,
            failure_explanation: null,
            rejected_message: null,
            ignored_code: null,
            ignored_message: null,
            plan_message_codes: [],
            plan_messages: [],
            entry_order: null,
            exit_order: null,
            trade_configuration: subscription.trade_configuration,
            created_at: at,
            updated_at: at,
            app_url: `${this.#url}/trades/${id}`,
        }
    }
}

/** Leaves only what fits in a list that others look at too. */
export function keep<Item>(items: Item[], fits: (item: Item) => boolean): void {
    items.splice(0, items.length, ...items.filter(fits))
}
