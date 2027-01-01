// The settings of a strategy and its subscriptions: how they are written, which is field by field, and how they are read, which is in groups.
import { listingOf } from './market.ts'
import { invalid, Problem } from './problem.ts'

type Input = Record<string, unknown>

const order = {
    value: 'market',
    signal_may_override: true,
}
const noExit = { type: null, value: null, signal_may_override: true }

/** The settings of a strategy that nobody changed. */
export const CONFIGURATION = {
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
        value: '10',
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

export type Configuration = {
    [Field in keyof typeof CONFIGURATION]: unknown
} & {
    sides: string
    quantity: Setting
    take_profit: Setting
    stop_loss: Setting & { order_type: unknown }
}

export interface Setting {
    type: string | null
    value: string | null
    signal_may_override: boolean
}

/** In which field the size is for each way to work it out. */
const SIZES: Record<string, string> = {
    fixed_quantity: 'quantity',
    amount_per_position: 'amount_per_position',
    risk_per_position: 'risk_per_position',
    risk_percent_per_position: 'risk_percent_per_position',
    percent_of_equity: 'percent_of_buying_power',
}
/** What is written by another name than it is read by. */
const WRITTEN = [
    'quantity_calculation_method',
    ...Object.values(SIZES),
    'use_signal_quantity',
    'use_signal_take_profit',
    'use_signal_stop_loss',
    'use_signal_entry_order_type',
    'use_signal_exit_order_type',
    'stop_loss_type',
    ...['take_profit', 'stop_loss'].flatMap(exit =>
        ['value_type', 'percent', 'amount', 'pnl_amount'].map(
            field => `${exit}_${field}`,
        ),
    ),
]
const SIDES = ['both', 'long', 'short']

export const isSetting = (field: string): boolean =>
    WRITTEN.includes(field) ||
    (field in CONFIGURATION &&
        !['quantity', 'take_profit', 'stop_loss'].includes(field))

const text = (value: unknown): string | null =>
    value === undefined || value === null ? null : String(value)

/** The settings after some of them are written. */
export function configured(before: Configuration, input: Input): Configuration {
    const after: Configuration = { ...before }
    const plain = after as unknown as Input
    for (const [field, value] of Object.entries(input)) {
        if (!isSetting(field) || WRITTEN.includes(field)) {
            continue
        }
        if (field === 'sides' && !SIDES.includes(String(value ?? 'both'))) {
            throw invalid('sides', `It must be ${SIDES.join(', ')}.`)
        }
        const old = before[field as keyof Configuration]
        plain[field] =
            field === 'entry_order_type' || field === 'exit_order_type'
                ? { ...Object(old), value: value ?? 'market' }
                : field === 'trading_windows'
                  ? (value ?? [])
                  : field === 'sides'
                    ? (value ?? 'both')
                    : value
    }
    for (const way of ['entry', 'exit'] as const) {
        const override = input[`use_signal_${way}_order_type`]
        if (override !== undefined) {
            plain[`${way}_order_type`] = {
                ...Object(plain[`${way}_order_type`]),
                signal_may_override: override === true,
            }
        }
    }
    after.quantity = sizeFrom(before.quantity, input)
    after.take_profit = exitFrom('take_profit', before.take_profit, input)
    after.stop_loss = {
        ...before.stop_loss,
        ...exitFrom('stop_loss', before.stop_loss, input),
        ...('stop_loss_type' in input && { order_type: input.stop_loss_type }),
    }

    return after
}

function sizeFrom(before: Setting, input: Input): Setting {
    const method = text(input.quantity_calculation_method) ?? before.type
    const field = SIZES[method ?? '']
    if (method !== null && field === undefined) {
        throw invalid(
            'quantity_calculation_method',
            `It must be ${Object.keys(SIZES).join(', ')}.`,
        )
    }
    const isSame = method === before.type
    const value =
        field !== undefined && field in input
            ? text(input[field])
            : isSame
              ? before.value
              : null
    if (field !== undefined && !(Number(value) > 0)) {
        throw invalid(field, 'It must be above 0.')
    }
    const risks = method?.startsWith('risk') ?? false

    return {
        ...before,
        type: method,
        value,
        signal_may_override:
            input.use_signal_quantity === undefined
                ? before.signal_may_override
                : input.use_signal_quantity === true,
        ...{ will_apply: risks ? true : null },
    }
}

function exitFrom(
    name: 'take_profit' | 'stop_loss',
    before: Setting,
    input: Input,
): Setting {
    const type =
        `${name}_value_type` in input
            ? text(input[`${name}_value_type`])
            : before.type
    const field = `${name}_${type === 'pnl' ? 'pnl_amount' : type}`
    const value =
        type === null
            ? null
            : field in input
              ? text(input[field])
              : type === before.type
                ? before.value
                : null
    if (type !== null && !(Number(value) > 0)) {
        throw invalid(field, 'It must be above 0.')
    }
    const override = input[`use_signal_${name}`]

    return {
        ...before,
        type,
        value,
        signal_may_override:
            override === undefined
                ? before.signal_may_override
                : override === true,
    }
}

/** The symbols of a strategy, each of which there must be. */
export function checkedTickers(tickers: unknown): string[] {
    if (tickers === undefined || tickers === null) {
        return []
    }
    if (!Array.isArray(tickers)) {
        throw invalid('tickers', 'It must be a list of symbols.')
    }
    const names = tickers.map(String)
    const unknown = names.find(name => listingOf(name) === undefined)
    if (unknown !== undefined) {
        throw new Problem(
            422,
            'ticker_not_found',
            `The mock has no symbol "${unknown}".`,
        )
    }

    return names
}

/** The fields that are not the same in two objects, as `quantity.value` for one in a group. A list is one field. */
export function changedIn(
    before: unknown,
    after: unknown,
    path = '',
): string[] {
    if (JSON.stringify(before) === JSON.stringify(after)) {
        return []
    }
    const isGroup = [before, after].every(
        one => typeof one === 'object' && one !== null && !Array.isArray(one),
    )
    if (!isGroup) {
        return [path]
    }
    const old = Object(before) as Input
    const next = Object(after) as Input

    return Object.keys(next).flatMap(field =>
        changedIn(old[field], next[field], path ? `${path}.${field}` : field),
    )
}
