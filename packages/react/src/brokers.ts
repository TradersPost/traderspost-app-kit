/** The live list, which this one follows. */
export const BROKERS_PAGE = 'https://traderspost.io/connections'

/** Where a customer connects one. */
export const CONNECT_PAGE =
    'https://app.traderspost.io/app/trading/brokers/choose'

/** The brokers, exchanges and platforms of prop firms that TradersPost connects to, as the API names them. The most used come first, much as on that page. These are not all of them. */
export const BROKERS = [
    'Tradovate',
    'NinjaTrader',
    'TradeStation',
    'Alpaca',
    'Interactive Brokers',
    'ProjectX',
    'tastytrade',
    'Webull',
    'E*TRADE',
    'Tradier',
    'Coinbase',
    'Kraken',
    'Binance',
    'OANDA',
    'Public.com',
    'Crypto.com',
    'Bybit',
]

/** Where TradersPost has the logo of every broker and prop firm. The content security policy of your page has to allow images from its origin. */
const LOGOS = 'https://djvmrazth1gp2.cloudfront.net/images/icons/'

/** The address of a logo, by the name the API gives the broker. */
export const logoOf = (name: string): string =>
    `${LOGOS}${encodeURIComponent(name)}.svg`
