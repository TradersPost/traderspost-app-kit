// Every call of the API: its name in the SDK, where it is, what it needs and what can be asked of it. What is not here is not in the API either.

/** What a query parameter may say. Null is anything. */
export type Params = Record<string, readonly string[] | null>

/**
 * What a token needs. `sides` is the permission to trade in the paper or the live accounts that the call reaches, `config` is `write:config` with it, and
 * `stream` is any of the streams.
 */
export type Needs =
    | 'read:account'
    | 'read:trading'
    | 'read:analytics'
    | 'write:config'
    | 'sides'
    | 'config'
    | 'stream'

export type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

export interface Operation<Id extends string = string> {
    id: Id
    method: Method
    /** After `/v1/`, with `{id}` for what differs. */
    path: string
    needs: Needs
    params: Params
    /** The parameters that cannot be left out. */
    required: readonly string[]
    /** Whether it can be looked at first, with `dry_run`. */
    canPreview: boolean
}

const RANGE = [
    'today',
    'yesterday',
    'this_week',
    'last_week',
    'this_month',
    'last_month',
    'last_7_days',
    'last_30_days',
    'last_60_days',
    'last_90_days',
    'this_quarter',
    'last_quarter',
    'this_year',
    'last_year',
    'custom',
    'all_time',
] as const
const MODE = ['paper', 'live'] as const
const RESULT_ASSET = [
    'us_equity',
    'option',
    'index_options',
    'futures',
    'forex',
    'crypto',
] as const
const ASSET = [
    'us_equity',
    'futures',
    'option',
    'index_options',
    'crypto',
    'crypto_futures',
    'forex',
] as const
const TICKER_ASSET = [
    'us_equity',
    'option',
    'index',
    'index_options',
    'futures',
    'crypto',
    'crypto_futures',
    'forex',
] as const
const TIMEFRAME = [
    '1m',
    '5m',
    '15m',
    '30m',
    '1h',
    '4h',
    '1d',
    '1w',
    '1mo',
] as const
const EXPIRATION = [
    'zero_dte',
    'daily',
    'weekly',
    'monthly',
    'end_of_month',
    'quarterly',
    'leaps',
] as const
const MARKET_ASSET = [
    'us_equity',
    'option',
    'futures',
    'crypto',
    'crypto_futures',
    'forex',
] as const
const ORDER_BY = ['name', 'newest_first', 'last_updated'] as const
const EXCHANGE = [
    'AMEX',
    'ARCA',
    'BATS',
    'BELFOX',
    'CBOE',
    'CBOED',
    'CBOEF',
    'CBOT',
    'CDE',
    'CFE',
    'CME',
    'COMEX',
    'COINBASED',
    'CRYPTO',
    'ENDEX',
    'EUREX',
    'FOREX',
    'FTA',
    'FTXU',
    'HKFE',
    'ICE',
    'ICECRYPTO',
    'ICEUS',
    'ICEEU',
    'ICEEUSOFT',
    'IDEM',
    'IPE',
    'KSE',
    'LIFEU',
    'LMEOTC',
    'MATIF',
    'MEFFRV',
    'MGE',
    'MONEP',
    'NASDAQ',
    'NSE',
    'NYBOT',
    'NYMEX',
    'NYSE',
    'NYSELIFFE',
    'OMS',
    'OSE.JPN',
    'OTC',
    'PHLX',
    'SGX',
    'SMALL',
    'SMFE',
    'SNFE',
] as const
const TRADE_STATUS = [
    'new',
    'delayed',
    'approved',
    'queued',
    'dequeued',
    'rejected',
    'rejected_by_user',
    'ignored',
    'replaced',
    'processing',
    'canceling',
    'cancel_submitted',
    'waiting_for_cancel',
    'exiting',
    'exit_submitted',
    'waiting_for_exit',
    'entering',
    'enter_submitted',
    'submitted',
    'failed',
] as const

const ANY = null
const PAGE = { limit: ANY, cursor: ANY }
const BARS = {
    symbol: ANY,
    asset_class: TICKER_ASSET,
    timeframe: TIMEFRAME,
    session: ['regular', 'extended'],
    start: ANY,
    end: ANY,
    limit: ANY,
}
/** What the results can be narrowed by. */
const RESULTS = {
    date_range: RANGE,
    start_date: ANY,
    end_date: ANY,
    connection_account_id: ANY,
    mode: MODE,
    strategy_id: ANY,
    subscription_id: ANY,
    asset_class: RESULT_ASSET,
    symbols: ANY,
    side: ['buy', 'sell'],
    sentiment: ['bullish', 'bearish'],
    status: ['open', 'closed', 'expired'],
    pending_settlement: ['true', 'false'],
}

const get = <Id extends string>(
    id: Id,
    path: string,
    needs: Needs,
    params: Params = {},
    required: readonly string[] = [],
): Operation<Id> => ({
    id,
    method: 'GET',
    path,
    needs,
    params,
    required,
    canPreview: false,
})
/** What changes something. */
const write = <Id extends string>(
    id: Id,
    method: Method,
    path: string,
    needs: Needs,
    params: Params = {},
): Operation<Id> => ({
    id,
    method,
    path,
    needs,
    params,
    required: [],
    canPreview: true,
})
/** What is sent like a change and changes nothing that could be looked at first. */
const ask = <Id extends string>(
    id: Id,
    path: string,
    needs: Needs,
): Operation<Id> => ({ ...write(id, 'POST', path, needs), canPreview: false })

export const OPERATIONS = [
    get('getAccount', 'account', 'read:account'),
    get(
        'getAnalyticsBreakdown',
        'analytics/breakdown',
        'read:analytics',
        {
            ...RESULTS,
            group_by: [
                'symbol',
                'strategy',
                'connection_account',
                'asset_class',
            ],
        },
        ['group_by'],
    ),
    get('getAnalyticsCalendar', 'analytics/calendar', 'read:analytics', {
        ...RESULTS,
        interval: ['day', 'week', 'month'],
    }),
    get(
        'getAnalyticsCumulativePnl',
        'analytics/cumulative-pnl',
        'read:analytics',
        { ...RESULTS },
    ),
    get('getAnalyticsSummary', 'analytics/summary', 'read:analytics', {
        ...RESULTS,
    }),
    get('listAnalyticsTrades', 'analytics/trades', 'read:analytics', {
        ...RESULTS,
        order_by: ['newest', 'oldest', 'highest_pnl', 'lowest_pnl', 'symbol'],
        fields: ANY,
        ...PAGE,
    }),
    get('getAnalyticsTrade', 'analytics/trades/{id}', 'read:analytics'),
    get('listBrokers', 'brokers', 'read:account', { ...PAGE }),
    get('getBroker', 'brokers/{id}', 'read:account'),
    get('getBrokerCapabilities', 'brokers/{id}/capabilities', 'read:account', {
        asset_class: ASSET,
    }),
    get('listConnectionAccounts', 'connection-accounts', 'read:trading', {
        connection_id: ANY,
        mode: MODE,
        name: ANY,
        broker: ANY,
        ...PAGE,
    }),
    write(
        'deleteConnectionAccounts',
        'POST',
        'connection-accounts/delete',
        'config',
    ),
    write(
        'disableConnectionAccounts',
        'POST',
        'connection-accounts/disable',
        'config',
    ),
    write(
        'enableConnectionAccounts',
        'POST',
        'connection-accounts/enable',
        'config',
    ),
    write(
        'lockConnectionAccounts',
        'POST',
        'connection-accounts/lock',
        'config',
    ),
    write(
        'deleteConnectionAccount',
        'DELETE',
        'connection-accounts/{id}',
        'config',
        { mode: MODE },
    ),
    get('getConnectionAccount', 'connection-accounts/{id}', 'read:trading', {
        mode: MODE,
    }),
    get(
        'listConnectionAccountBars',
        'connection-accounts/{id}/bars',
        'read:trading',
        { ...BARS, mode: MODE },
        ['symbol', 'timeframe'],
    ),
    get(
        'getConnectionAccountBrokerAccount',
        'connection-accounts/{id}/broker-account',
        'read:trading',
        { mode: MODE },
    ),
    write(
        'disableConnectionAccount',
        'POST',
        'connection-accounts/{id}/disable',
        'config',
    ),
    write(
        'enableConnectionAccount',
        'POST',
        'connection-accounts/{id}/enable',
        'config',
    ),
    write(
        'lockConnectionAccount',
        'POST',
        'connection-accounts/{id}/lock',
        'config',
    ),
    get(
        'listConnectionAccountOptionExpirations',
        'connection-accounts/{id}/options/expirations',
        'read:trading',
        { symbol: ANY, expiration_type: EXPIRATION, mode: MODE },
        ['symbol'],
    ),
    get(
        'listConnectionAccountOptionStrikes',
        'connection-accounts/{id}/options/strikes',
        'read:trading',
        {
            symbol: ANY,
            expiration_date: ANY,
            option_type: ['call', 'put'],
            strike_count: ANY,
            expiration_type: EXPIRATION,
            mode: MODE,
        },
        ['symbol', 'expiration_date'],
    ),
    write(
        'cancelAllConnectionAccountOrders',
        'DELETE',
        'connection-accounts/{id}/orders',
        'sides',
        { mode: MODE, symbols: ANY, asset_classes: ANY },
    ),
    write(
        'createConnectionAccountOrder',
        'POST',
        'connection-accounts/{id}/orders',
        'sides',
    ),
    get(
        'listConnectionAccountOrders',
        'connection-accounts/{id}/orders',
        'read:trading',
        {
            mode: MODE,
            status: ['open', 'closed', 'all'],
            symbols: ANY,
            asset_classes: ANY,
            ...PAGE,
        },
    ),
    write(
        'cancelConnectionAccountOrder',
        'DELETE',
        'connection-accounts/{id}/orders/{order_id}',
        'sides',
        { mode: MODE },
    ),
    get(
        'getConnectionAccountOrder',
        'connection-accounts/{id}/orders/{order_id}',
        'read:trading',
        { mode: MODE },
    ),
    write(
        'modifyConnectionAccountOrder',
        'PATCH',
        'connection-accounts/{id}/orders/{order_id}',
        'sides',
    ),
    write(
        'closeAllConnectionAccountPositions',
        'DELETE',
        'connection-accounts/{id}/positions',
        'sides',
        { mode: MODE, symbols: ANY, asset_classes: ANY },
    ),
    get(
        'listConnectionAccountPositions',
        'connection-accounts/{id}/positions',
        'read:trading',
        {
            mode: MODE,
            symbols: ANY,
            asset_classes: ANY,
            quote_currency: ANY,
            ...PAGE,
        },
    ),
    write(
        'closeConnectionAccountPosition',
        'DELETE',
        'connection-accounts/{id}/positions/{symbol}',
        'sides',
        { mode: MODE, asset_class: ASSET },
    ),
    get(
        'getConnectionAccountPosition',
        'connection-accounts/{id}/positions/{symbol}',
        'read:trading',
        { mode: MODE, asset_class: ASSET },
    ),
    get(
        'getConnectionAccountQuote',
        'connection-accounts/{id}/quote',
        'read:trading',
        { symbol: ANY, asset_class: TICKER_ASSET, mode: MODE },
        ['symbol'],
    ),
    get(
        'listConnectionAccountQuotes',
        'connection-accounts/{id}/quotes',
        'read:trading',
        { symbols: ANY, asset_class: TICKER_ASSET, mode: MODE },
        ['symbols'],
    ),
    write(
        'resetConnectionAccount',
        'POST',
        'connection-accounts/{id}/reset',
        'write:config',
    ),
    get(
        'verifyConnectionAccount',
        'connection-accounts/{id}/verification',
        'read:trading',
        { mode: MODE, probe: ['true', 'false'] },
    ),
    write('createConnection', 'POST', 'connections', 'write:config'),
    get('listConnections', 'connections', 'read:trading', {
        name: ANY,
        broker: ANY,
        enabled: ['true', 'false'],
        ...PAGE,
    }),
    write('deleteConnections', 'POST', 'connections/delete', 'config'),
    write('disableConnections', 'POST', 'connections/disable', 'config'),
    write('enableConnections', 'POST', 'connections/enable', 'config'),
    write('lockConnections', 'POST', 'connections/lock', 'config'),
    write('deleteConnection', 'DELETE', 'connections/{id}', 'config'),
    get('getConnection', 'connections/{id}', 'read:trading'),
    write('disableConnection', 'POST', 'connections/{id}/disable', 'config'),
    write('enableConnection', 'POST', 'connections/{id}/enable', 'config'),
    write('lockConnection', 'POST', 'connections/{id}/lock', 'config'),
    get(
        'listMarketDataBars',
        'market-data/{source}/bars',
        'read:trading',
        { ...BARS },
        ['symbol', 'timeframe'],
    ),
    get(
        'getMarketCalendar',
        'market/calendar',
        'read:trading',
        { asset_class: MARKET_ASSET, start_date: ANY, end_date: ANY },
        ['asset_class'],
    ),
    get(
        'getMarketClock',
        'market/clock',
        'read:trading',
        { asset_class: MARKET_ASSET },
        ['asset_class'],
    ),
    get('listSignals', 'signals', 'read:trading', {
        strategy_id: ANY,
        webhook_id: ANY,
        symbol: ANY,
        status: ['success', 'failed'],
        asset_class: ASSET,
        date_range: RANGE,
        start: ANY,
        end: ANY,
        ...PAGE,
    }),
    write('submitSignal', 'POST', 'signals', 'sides'),
    ask('buildSignal', 'signals/build', 'read:trading'),
    get('getSignal', 'signals/{id}', 'read:trading'),
    get('listStockDividends', 'stocks/dividends', 'read:trading', {
        symbol: ANY,
        start_date: ANY,
        end_date: ANY,
        ...PAGE,
    }),
    get('listStockSplits', 'stocks/splits', 'read:trading', {
        symbol: ANY,
        start_date: ANY,
        end_date: ANY,
        ...PAGE,
    }),
    write('createStrategy', 'POST', 'strategies', 'config'),
    get('listStrategies', 'strategies', 'read:trading', {
        owned: ['true', 'false'],
        name: ANY,
        symbol: ANY,
        webhook_id: ANY,
        allow_any_ticker: ['true', 'false'],
        asset_class: ASSET,
        enabled: ['true', 'false'],
        visibility: ['private', 'unlisted'],
        order_by: ORDER_BY,
        fields: ANY,
        ...PAGE,
    }),
    write('deleteStrategies', 'POST', 'strategies/delete', 'config'),
    write('disableStrategies', 'POST', 'strategies/disable', 'config'),
    write('enableStrategies', 'POST', 'strategies/enable', 'config'),
    write('deleteStrategy', 'DELETE', 'strategies/{id}', 'config'),
    get('getStrategy', 'strategies/{id}', 'read:trading'),
    write('updateStrategy', 'PATCH', 'strategies/{id}', 'config'),
    write(
        'grantStrategyAccess',
        'POST',
        'strategies/{id}/access',
        'write:config',
    ),
    get('listStrategyAccess', 'strategies/{id}/access', 'read:trading', {
        ...PAGE,
    }),
    write(
        'deleteStrategyAccesses',
        'POST',
        'strategies/{id}/access/delete',
        'write:config',
    ),
    write('disableStrategy', 'POST', 'strategies/{id}/disable', 'config'),
    write('enableStrategy', 'POST', 'strategies/{id}/enable', 'config'),
    write(
        'rotateStrategyWebhook',
        'POST',
        'strategies/{id}/rotate-webhook',
        'config',
    ),
    get('getStrategyWebhook', 'strategies/{id}/webhook', 'config'),
    ask('createStreamingSession', 'streaming/sessions', 'stream'),
    write('createSubscription', 'POST', 'subscriptions', 'config'),
    get('listSubscriptions', 'subscriptions', 'read:trading', {
        name: ANY,
        connection_account_id: ANY,
        mode: MODE,
        strategy_id: ANY,
        symbol: ANY,
        owned: ['true', 'false'],
        asset_class: ASSET,
        allow_any_ticker: ['true', 'false'],
        enabled: ['true', 'false'],
        order_by: ORDER_BY,
        fields: ANY,
        ...PAGE,
    }),
    write('deleteSubscriptions', 'POST', 'subscriptions/delete', 'config'),
    write('disableSubscriptions', 'POST', 'subscriptions/disable', 'config'),
    write('enableSubscriptions', 'POST', 'subscriptions/enable', 'config'),
    get(
        'checkSubscriptionTickerRollover',
        'subscriptions/ticker-rollover',
        'read:trading',
        { subscription_id: ANY },
    ),
    write('deleteSubscription', 'DELETE', 'subscriptions/{id}', 'config'),
    get('getSubscription', 'subscriptions/{id}', 'read:trading'),
    write('updateSubscription', 'PATCH', 'subscriptions/{id}', 'config'),
    write(
        'disableSubscription',
        'POST',
        'subscriptions/{id}/disable',
        'config',
    ),
    write('enableSubscription', 'POST', 'subscriptions/{id}/enable', 'config'),
    ask(
        'checkSubscriptionLiveReadiness',
        'subscriptions/{id}/live-readiness',
        'read:trading',
    ),
    get('listTickers', 'tickers', 'read:trading', {
        query: ANY,
        exchange: EXCHANGE,
        asset_class: TICKER_ASSET,
        connection_account_id: ANY,
        mode: MODE,
        include_contracts: ['true', 'false'],
        ...PAGE,
    }),
    get('getTicker', 'tickers/{id}', 'read:trading'),
    get('listTrades', 'trades', 'read:trading', {
        id: ANY,
        connection_account_id: ANY,
        mode: MODE,
        strategy_id: ANY,
        subscription_id: ANY,
        signal_id: ANY,
        symbol: ANY,
        status: TRADE_STATUS,
        asset_class: ASSET,
        date_range: RANGE,
        start: ANY,
        end: ANY,
        fields: ANY,
        ...PAGE,
    }),
    get('getTrade', 'trades/{id}', 'read:trading'),
    write('updateTrade', 'PATCH', 'trades/{id}', 'sides'),
    write('approveTrade', 'POST', 'trades/{id}/approve', 'sides'),
    write('markTradeRead', 'POST', 'trades/{id}/mark-read', 'write:config'),
    write('rejectTrade', 'POST', 'trades/{id}/reject', 'sides'),
    write('retryTrade', 'POST', 'trades/{id}/retry', 'sides'),
    write('unqueueTrade', 'POST', 'trades/{id}/unqueue', 'sides'),
] as const

export type OperationId = (typeof OPERATIONS)[number]['id']

/** The operation at a path, with what stands at the names in it, or else the methods that the path has. */
export function findOperation(
    method: string,
    path: readonly string[],
):
    | { operation: Operation<OperationId>; names: Record<string, string> }
    | { allowed: Method[] } {
    const at = OPERATIONS.flatMap(operation => {
        const names = namesIn(operation.path.split('/'), path)

        return names === null ? [] : [{ operation, names }]
    })
    // `strategies/delete` is a call of its own, and no strategy with that id.
    const fixed = at.toSorted(
        (a, b) => Object.keys(a.names).length - Object.keys(b.names).length,
    )
    const found = fixed.find(({ operation }) => operation.method === method)

    return found ?? { allowed: at.map(({ operation }) => operation.method) }
}

/** What stands at the places of the names, or null when it is another path. */
function namesIn(
    pattern: readonly string[],
    path: readonly string[],
): Record<string, string> | null {
    if (pattern.length !== path.length) {
        return null
    }
    const names: Record<string, string> = {}
    for (const [i, part] of pattern.entries()) {
        const given = path[i] ?? ''
        if (part.startsWith('{')) {
            names[part.slice(1, -1)] = given
        } else if (part !== given) {
            return null
        }
    }

    return names
}
