// The brokers of the invented accounts. Each takes what the real one takes through TradersPost, so that the order form differs by broker as it does
// for a customer. No request goes to any of them.

export interface MockBrokerInfo {
    id: string
    slug: string
    name: string
    /** The types of order it takes, by asset class. What is not in it is not traded there. */
    orderTypes: Record<string, string[]>
    /** The asset classes whose orders can have a take profit and a stop loss. */
    brackets: string[]
    durations: string[]
    /** The asset classes in which one order can close a position and open the other side. */
    netting?: string[]
    isWithoutMarketData?: boolean
    /** The platform that runs it, when that is another one. */
    platform?: string
    isPropFirm?: boolean
    /** Both when it is left out. */
    modes?: ('live' | 'paper')[]
    /** A changed order is a new one there, and the old one is `replaced`. */
    isReplacing?: boolean
    /** It says what a position is worth and cost. The others leave that out. */
    saysWorth?: boolean
    /** What a fill costs: for each contract, or a share of the amount. */
    fee?: { perContract: number } | { share: number }
    /** Nothing can be sold that is not held, in these asset classes. */
    withoutShorts?: string[]
}

const NO_TRAILING = ['market', 'limit', 'stop', 'stop_limit']
const ALL_TYPES = [...NO_TRAILING, 'trailing_stop']

const idOf = (count: number) => `00000000-0000-4000-8000-0000000001${count}`

/** The paper broker of TradersPost. It takes brackets here, which it does not in TradersPost, so that all of the app can be tried in one account. */
export const TRADERSPOST: MockBrokerInfo = {
    id: idOf(10),
    slug: 'traderspost',
    name: 'TradersPost',
    orderTypes: {
        us_equity: NO_TRAILING,
        crypto: NO_TRAILING,
        option: ['market', 'limit'],
        futures: NO_TRAILING,
    },
    brackets: ['us_equity', 'crypto', 'futures'],
    netting: ['futures'],
    durations: ['day', 'gtc'],
    modes: ['paper'],
}

export const COINBASE: MockBrokerInfo = {
    id: idOf(11),
    slug: 'coinbase',
    name: 'Coinbase',
    orderTypes: { crypto: ['market', 'limit', 'stop_limit'] },
    brackets: [],
    durations: ['gtc', 'ioc', 'fok'],
    withoutShorts: ['crypto'],
}

export const ALPACA: MockBrokerInfo = {
    id: idOf(12),
    slug: 'alpaca',
    name: 'Alpaca',
    orderTypes: {
        us_equity: ALL_TYPES,
        crypto: ['market', 'limit', 'stop_limit'],
        option: NO_TRAILING,
    },
    brackets: ['us_equity'],
    durations: ['day', 'gtc'],
    withoutShorts: ['crypto'],
}

export const TRADESTATION: MockBrokerInfo = {
    id: idOf(13),
    slug: 'ts',
    name: 'TradeStation',
    orderTypes: {
        us_equity: ALL_TYPES,
        option: ALL_TYPES,
        futures: ALL_TYPES,
    },
    brackets: ['us_equity', 'futures'],
    durations: ['day', 'gtc'],
}

/** It shares no market data, so its chart is of TradersPost's. The mock has futures there, of which TradersPost has no candles yet. */
export const TRADOVATE: MockBrokerInfo = {
    id: idOf(14),
    slug: 'tradovate',
    name: 'Tradovate',
    orderTypes: { futures: ALL_TYPES },
    brackets: ['futures'],
    netting: ['futures'],
    durations: ['day', 'gtc', 'ioc', 'fok'],
    isWithoutMarketData: true,
}

export const TRADIER: MockBrokerInfo = {
    id: idOf(15),
    slug: 'tradier',
    name: 'Tradier',
    orderTypes: {
        us_equity: NO_TRAILING,
        option: NO_TRAILING,
        index_options: NO_TRAILING,
    },
    brackets: ['us_equity', 'option'],
    durations: ['day', 'gtc'],
    saysWorth: true,
}

export const IBKR: MockBrokerInfo = {
    id: idOf(16),
    slug: 'ibkr',
    name: 'Interactive Brokers',
    orderTypes: { us_equity: ALL_TYPES },
    brackets: ['us_equity'],
    durations: ['day', 'gtc', 'opg', 'ioc'],
    saysWorth: true,
}

export const KRAKEN: MockBrokerInfo = {
    id: idOf(17),
    slug: 'kraken',
    name: 'Kraken',
    orderTypes: { crypto: NO_TRAILING },
    brackets: [],
    durations: ['gtc', 'ioc'],
    modes: ['live'],
    fee: { share: 0.0026 },
    withoutShorts: ['crypto'],
}

export const OANDA: MockBrokerInfo = {
    id: idOf(18),
    slug: 'oanda',
    name: 'OANDA',
    orderTypes: { forex: ['market', 'limit', 'stop', 'trailing_stop'] },
    brackets: ['forex'],
    durations: ['day', 'gtc', 'ioc', 'fok'],
    netting: ['forex'],
    modes: ['live'],
    isReplacing: true,
}

/** A firm whose accounts are an evaluation with rules of its own. Another platform carries them. */
export const TOPSTEP: MockBrokerInfo = {
    id: idOf(19),
    slug: 'topstep',
    name: 'Topstep',
    platform: 'projectx',
    isPropFirm: true,
    orderTypes: { futures: ['market', 'limit', 'stop', 'trailing_stop'] },
    brackets: ['futures'],
    netting: ['futures'],
    durations: ['day'],
    isWithoutMarketData: true,
    fee: { perContract: 0.74 },
}

export const BROKERS = [
    TRADERSPOST,
    COINBASE,
    ALPACA,
    TRADESTATION,
    TRADOVATE,
    TRADIER,
    IBKR,
    KRAKEN,
    OANDA,
    TOPSTEP,
]

/** The one with an id or a slug. */
export const brokerOf = (wanted: string): MockBrokerInfo | undefined =>
    BROKERS.find(({ id, slug }) => [id, slug].includes(wanted))

/** What the account of a broker streams. */
export const channelsOf = (slug: string): string[] => [
    ...(brokerOf(slug)?.isWithoutMarketData ? [] : ['bars', 'quotes']),
    'orders',
    'positions',
]
