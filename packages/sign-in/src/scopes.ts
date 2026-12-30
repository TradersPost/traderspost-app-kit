import { Scope } from '@traderspost/sdk'

/** For an app that only looks: accounts, positions, orders and prices, live. */
export const LOOK_SCOPES: Scope[] = [
    Scope.ReadAccount,
    Scope.ReadTrading,
    Scope.StreamMarket,
    Scope.StreamTrading,
]

/** For an app that trades. With real money only when the person chose that. */
export const tradeScopes = (isLive: boolean): Scope[] => [
    ...LOOK_SCOPES,
    Scope.WriteTradingPaper,
    ...(isLive ? [Scope.WriteTradingLive] : []),
]
