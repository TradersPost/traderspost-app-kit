// One strategy, the subscription that trades it in an account, and the signal and the trade of its last alert. They are only there to be read.
import type { MockBrokerInfo } from './brokers.ts'
import { priceAt } from './market.ts'
import type { StreamedAccount } from './stream.ts'

const SYMBOL = 'AAPL'
const ASSET_CLASS = 'us_equity'
const QUANTITY = '10'
const AN_HOUR = 3_600_000

const idOf = (kind: number) => `00000000-0000-4000-a000-00000000000${kind}`
const STRATEGY = idOf(1)
const WEBHOOK = idOf(2)
const SUBSCRIPTION = idOf(3)
const SIGNAL = idOf(4)
const TRADE = idOf(5)

const order = {
    value: 'market',
    signal_may_override: true,
}
const noExit = { type: null, value: null, signal_may_override: true }

const CONFIGURATION = {
    sides: 'both',
    entry_order_type: order,
    exit_order_type: order,
    allow_entry_extended_hours: false,
    allow_exit_extended_hours: false,
    allow_add_to_position: false,
    subtract_exit_quantity: false,
    timezone: null,
    trading_windows: [],
    allow_exit_outside_trading_windows: true,
    quantity: {
        type: 'fixed_quantity',
        value: QUANTITY,
        signal_may_override: true,
        will_apply: null,
    },
    take_profit: noExit,
    stop_loss: { ...noExit, order_type: null },
    sides_swapping_enabled: true,
    sides_isolated: false,
    ignore_exits: false,
    option_type: null,
    invert_puts: false,
    intrinsic_value: null,
    expiration_type: null,
    expiration: null,
    strike_count: null,
    strikes_away: null,
    signal_quantity_multiplier: null,
    use_fractional_quantity: false,
    trade_locking_enabled: true,
    cancel_enabled: true,
    cancel_wait_timeout: null,
    exit_wait_timeout: null,
    retry_failed_to_plan: false,
    retry_max_retries: null,
    retry_delay_milliseconds: null,
    retry_multiplier: null,
    retry_max_delay_milliseconds: null,
    exit_breakeven_offset: null,
    use_signal_settings: true,
    use_signal_contract: false,
    use_signal_entry_time_in_force: true,
    use_signal_exit_time_in_force: true,
    use_signal_entry_price: true,
    use_signal_exit_price: true,
    entry_time_in_force: 'day',
    entry_market_price_type: null,
    entry_trail_type: null,
    entry_trail_amount: null,
    entry_trail_percent: null,
    entry_bid_ask_spread_value_type: null,
    entry_bid_ask_spread_filter: null,
    entry_bid_ask_spread_filter_percent: null,
    use_signal_entry_bid_ask_spread_filter: false,
    entry_cancel_after: null,
    use_signal_entry_cancel_after: true,
    entry_reject_after: null,
    use_signal_entry_reject_after: false,
    exit_time_in_force: 'day',
    exit_market_price_type: null,
    exit_trail_type: null,
    exit_trail_amount: null,
    exit_trail_percent: null,
    exit_bid_ask_spread_value_type: null,
    exit_bid_ask_spread_filter: null,
    exit_bid_ask_spread_filter_percent: null,
    use_signal_exit_bid_ask_spread_filter: false,
    exit_cancel_after: null,
    use_signal_exit_cancel_after: true,
    exit_reject_after: null,
    use_signal_exit_reject_after: false,
}

/** The paper account comes first. Without an account that trades the stock there is a strategy and nobody subscribed to it. */
export function strategiesOf(
    accounts: StreamedAccount[],
    brokers: MockBrokerInfo[],
    url: string,
) {
    const fitting = accounts.filter(({ slug }) =>
        brokers.some(one => one.slug === slug && ASSET_CLASS in one.orderTypes),
    )
    const account = fitting.find(({ mode }) => mode === 'paper') ?? fitting[0]
    const sent = Date.now() - AN_HOUR
    const at = (offset: number) => new Date(sent + offset).toISOString()
    const created = at(-30 * 24 * AN_HOUR)
    const price = priceAt(SYMBOL, sent).toFixed(2)
    const strategy = {
        id: STRATEGY,
        owned: true,
        name: 'Apple breakout',
        description: null,
        style: 'systematic',
        asset_class: ASSET_CLASS,
        enabled: true,
        published: false,
        defaults: true,
        allow_auto_submit: true,
        allow_live_trading: true,
        allow_any_ticker: false,
        tickers: [SYMBOL],
        allow_batch_signals: false,
        trade_locking_enabled: true,
        webhook: {
            id: WEBHOOK,
            name: 'Apple breakout',
            asset_class: ASSET_CLASS,
            enabled: true,
            allow_any_ticker: false,
            allowed_sender: 'any',
            limit_to_ip_addresses: [],
            tickers: [SYMBOL],
            created_at: created,
            updated_at: created,
        },
        trade_configuration: CONFIGURATION,
        created_at: created,
        updated_at: created,
        app_url: `${url}/strategies/${STRATEGY}`,
    }
    const webhook = {
        webhook_id: WEBHOOK,
        url: `${url}/webhook/${WEBHOOK}/mock`,
    }
    if (account === undefined) {
        return {
            strategies: [strategy] as const,
            webhook,
            subscriptions: [],
            signals: [],
            trades: [],
        }
    }

    return {
        strategies: [strategy] as const,
        webhook,
        subscriptions: [
            {
                id: SUBSCRIPTION,
                name: `Apple breakout in ${account.name}`,
                strategy_id: STRATEGY,
                connection_account_id: account.id,
                enabled: true,
                paused: false,
                auto_submit: true,
                entry_locked: false,
                entry_lock_until: null,
                mode: account.mode,
                allow_any_ticker: false,
                tickers: [SYMBOL],
                asset_class: ASSET_CLASS,
                trade_configuration: CONFIGURATION,
                dropped_exit_legs: [],
                warnings: [],
                created_at: created,
                updated_at: created,
                app_url: `${url}/subscriptions/${SUBSCRIPTION}`,
            },
        ],
        signals: [
            {
                id: SIGNAL,
                webhook_id: WEBHOOK,
                strategy_name: strategy.name,
                symbol: SYMBOL,
                action: 'buy',
                sentiment: null,
                payload: { ticker: SYMBOL, action: 'buy' },
                status: 'success',
                message: null,
                message_code: null,
                message_title: null,
                payload_description: null,
                user_agent: '',
                sent_by: 'trading_view',
                ip: null,
                handled_at: at(400),
                sent_at: null,
                received_at: at(0),
                duration_ms: null,
                created_at: at(0),
                app_url: `${url}/signals/${SIGNAL}`,
            },
        ],
        trades: [
            {
                id: TRADE,
                subscription_id: SUBSCRIPTION,
                signal_id: SIGNAL,
                connection_account_id: account.id,
                broker_entry_order_id: 'mock-strategy-1',
                broker_exit_order_id: null,
                symbol: SYMBOL,
                asset_class: ASSET_CLASS,
                status: 'submitted',
                action: 'buy',
                mode: account.mode,
                auto_submit: true,
                reviewed: false,
                failure_code: null,
                failure_explanation: null,
                rejected_message: null,
                ignored_code: null,
                ignored_message: null,
                plan_message_codes: [],
                plan_messages: [],
                entry_order: {
                    id: 'mock-strategy-1',
                    symbol: SYMBOL,
                    side: 'buy',
                    type: 'market',
                    status: 'filled',
                    quantity: QUANTITY,
                    filled_quantity: QUANTITY,
                    limit_price: null,
                    stop_price: null,
                    average_fill_price: price,
                    filled_at: at(900),
                },
                exit_order: null,
                trade_configuration: CONFIGURATION,
                created_at: at(200),
                updated_at: at(900),
                app_url: `${url}/trades/${TRADE}`,
            },
        ],
    }
}
