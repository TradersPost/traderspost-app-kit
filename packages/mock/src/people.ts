// The customers of the scenarios: what they have at their brokers, and what they automate. All of them are invented.
import type { MockAccount } from './accounts.ts'
import type { StartStrategy } from './automation.ts'
import { BROKERS } from './brokers.ts'
import { expirations, listingOf, priceAt, strikesOf } from './market.ts'

interface Person {
    accounts: MockAccount[]
    strategies?: StartStrategy[]
}

/** The contract that a future is traded by now. */
const contractOf = (root: string): string => listingOf(root)?.contract ?? root

/** An option near the price, which ends in a few weeks. */
function optionOn(root: string, side: 'call' | 'put', place = 2): string {
    const date = expirations()[place]?.expiration_date ?? ''
    const [strike] = strikesOf(root, date, side, 1)

    return strike?.symbol ?? root
}

export function everything(): Person {
    return {
        accounts: [
            {
                broker: 'traderspost',
                mode: 'paper',
                name: 'Practice',
                positions: [
                    { symbol: 'AAPL', quantity: 50, daysAgo: 12 },
                    { symbol: 'TSLA', quantity: -10, daysAgo: 3 },
                    { symbol: 'ETH-USD', quantity: 1.5, daysAgo: 20 },
                ],
                orders: [
                    {
                        symbol: 'MSFT',
                        side: 'buy',
                        quantity: 5,
                        type: 'limit',
                        away: -0.02,
                        status: 'expired',
                        hoursAgo: 50,
                        timeInForce: 'day',
                    },
                    {
                        symbol: 'NVDA',
                        side: 'buy',
                        quantity: 20,
                        type: 'limit',
                        away: -0.03,
                        takeProfit: 0.05,
                        stopLoss: -0.08,
                        hoursAgo: 1,
                    },
                ],
            },
            {
                broker: 'alpaca',
                mode: 'paper',
                name: 'Stocks on margin',
                type: 'margin',
                positions: [
                    { symbol: 'SPY', quantity: 40, daysAgo: 35 },
                    { symbol: 'AMD', quantity: -25, daysAgo: 6 },
                    { symbol: 'GOOGL', quantity: 15, daysAgo: 1 },
                ],
                orders: [
                    {
                        symbol: 'SPY',
                        side: 'buy',
                        quantity: 40,
                        status: 'filled',
                        hoursAgo: 840,
                    },
                    {
                        symbol: 'META',
                        side: 'buy',
                        quantity: 4,
                        type: 'limit',
                        away: -0.01,
                        status: 'canceled',
                        hoursAgo: 26,
                    },
                    {
                        symbol: 'F',
                        side: 'sell',
                        quantity: 900,
                        status: 'rejected',
                        hoursAgo: 22,
                        reason: 'There are no shares to borrow.',
                    },
                    {
                        symbol: 'GOOGL',
                        side: 'sell',
                        quantity: 15,
                        type: 'trailing_stop',
                        away: 0.04,
                        hoursAgo: 20,
                    },
                    {
                        symbol: 'SPY',
                        side: 'sell',
                        quantity: 40,
                        takeProfit: 0.04,
                        stopLoss: -0.03,
                        isOco: true,
                        hoursAgo: 4,
                    },
                    {
                        symbol: 'AMZN',
                        side: 'buy',
                        quantity: 30,
                        type: 'limit',
                        away: -0.002,
                        status: 'partially_filled',
                        hoursAgo: 0.1,
                    },
                ],
            },
            {
                broker: 'ibkr',
                mode: 'live',
                name: 'Long term',
                type: 'cash',
                cash: 18_250,
                positions: [
                    { symbol: 'JPM', quantity: 60, daysAgo: 210 },
                    { symbol: 'KO', quantity: 200, daysAgo: 160 },
                    { symbol: 'IWM', quantity: 35, daysAgo: 90 },
                ],
                orders: [
                    {
                        symbol: 'KO',
                        side: 'buy',
                        quantity: 100,
                        type: 'limit',
                        away: -0.05,
                        hoursAgo: 72,
                    },
                ],
            },
            {
                broker: 'tradier',
                mode: 'live',
                name: 'Options',
                type: 'margin',
                cash: 42_000,
                positions: [
                    {
                        symbol: optionOn('AAPL', 'call'),
                        quantity: 4,
                        daysAgo: 5,
                    },
                    {
                        symbol: optionOn('SPY', 'put', 4),
                        quantity: 2,
                        daysAgo: 9,
                    },
                    {
                        symbol: optionOn('TSLA', 'call', 1),
                        quantity: -1,
                        daysAgo: 2,
                    },
                ],
                orders: [
                    {
                        symbol: optionOn('AAPL', 'call'),
                        side: 'sell',
                        quantity: 4,
                        type: 'limit',
                        away: 0.4,
                        hoursAgo: 30,
                    },
                ],
            },
            {
                broker: 'ts',
                mode: 'live',
                name: 'Futures',
                login: 'TradeStation',
                cash: 65_000,
                positions: [
                    { symbol: contractOf('MES'), quantity: 3, daysAgo: 1 },
                    { symbol: contractOf('CL'), quantity: -1, daysAgo: 1 },
                ],
                orders: [
                    {
                        symbol: contractOf('MES'),
                        side: 'sell',
                        quantity: 3,
                        type: 'stop',
                        away: -0.01,
                        hoursAgo: 6,
                    },
                    {
                        symbol: contractOf('GC'),
                        side: 'buy',
                        quantity: 1,
                        type: 'stop_limit',
                        away: 0.01,
                        hoursAgo: 3,
                    },
                ],
            },
            {
                broker: 'ts',
                mode: 'live',
                name: 'Retirement',
                login: 'TradeStation',
                type: 'cash',
                cash: 9_400,
                positions: [{ symbol: 'QQQ', quantity: 22, daysAgo: 130 }],
            },
            {
                broker: 'topstep',
                mode: 'paper',
                name: 'Evaluation 50K',
                type: 'evaluation',
                cash: 50_000,
                lossToday: 420,
                positions: [{ symbol: contractOf('MNQ'), quantity: 2 }],
            },
            {
                broker: 'tradovate',
                mode: 'paper',
                name: 'Futures practice',
                cash: 50_000,
            },
            {
                broker: 'kraken',
                mode: 'live',
                name: 'Coins',
                type: 'cash',
                cash: 3_150,
                positions: [
                    { symbol: 'BTC-USD', quantity: 0.14, daysAgo: 75 },
                    { symbol: 'SOL-USD', quantity: 22, daysAgo: 14 },
                    { symbol: 'DOGE-USD', quantity: 9_000, daysAgo: 40 },
                ],
                orders: [
                    {
                        symbol: 'BTC-USD',
                        side: 'buy',
                        quantity: 0.02,
                        type: 'limit',
                        away: -0.06,
                        hoursAgo: 15,
                    },
                ],
            },
            {
                broker: 'oanda',
                mode: 'live',
                name: 'Currencies',
                type: 'margin',
                cash: 12_000,
                positions: [
                    { symbol: 'EUR/USD', quantity: 10_000, daysAgo: 2 },
                    { symbol: 'USD/CAD', quantity: -5_000, daysAgo: 1 },
                ],
                orders: [
                    {
                        symbol: 'GBP/USD',
                        side: 'buy',
                        quantity: 5_000,
                        type: 'limit',
                        away: -0.005,
                        status: 'replaced',
                        hoursAgo: 8,
                    },
                    {
                        symbol: 'GBP/USD',
                        side: 'buy',
                        quantity: 5_000,
                        type: 'limit',
                        away: -0.004,
                        hoursAgo: 7,
                    },
                ],
            },
            {
                broker: 'coinbase',
                mode: 'live',
                name: 'Turned off',
                cash: 500,
                isOff: true,
                isNew: true,
            },
        ],
        strategies: [
            {
                name: 'Apple breakout',
                description: 'Buys a new high and sells at the first weakness.',
                tickers: ['AAPL'],
                settings: {
                    take_profit_value_type: 'percent',
                    take_profit_percent: '4',
                    stop_loss_value_type: 'percent',
                    stop_loss_percent: '2',
                },
                subscriptions: [{ account: 0 }, { account: 1, isManual: true }],
                signals: [
                    { hoursAgo: 1, action: 'buy' },
                    { hoursAgo: 27, action: 'exit' },
                    {
                        hoursAgo: 51,
                        action: 'buy',
                        trade: 'failed',
                        message: 'There is not enough buying power.',
                    },
                    {
                        hoursAgo: 75,
                        action: 'exit',
                        trade: 'rejected',
                        code: 'no-open-position',
                        message: 'There is no open position in AAPL.',
                    },
                    { hoursAgo: 99, action: 'buy', trade: 'ignored' },
                    {
                        hoursAgo: 120,
                        action: 'buy',
                        ticker: 'AAPLE',
                        isRefused: true,
                        code: 'invalid-ticker',
                        message: 'The strategy does not trade AAPLE.',
                    },
                ],
                sharedWith: ['Example Friend'],
            },
            {
                name: 'Index futures, both ways',
                description: 'Turns with the trend of the last hours.',
                tickers: ['MES', 'MNQ'],
                settings: { sides_swapping_enabled: true, quantity: '1' },
                subscriptions: [{ account: 4 }, { account: 6 }, { account: 7 }],
                signals: [
                    { hoursAgo: 3, action: 'buy', ticker: 'MES' },
                    { hoursAgo: 9, action: 'sell', ticker: 'MNQ' },
                    { hoursAgo: 30, action: 'exit', ticker: 'MNQ' },
                ],
            },
            {
                name: 'Coins on a dip',
                description: 'Waits for a person to say yes.',
                tickers: ['BTC-USD', 'SOL-USD'],
                settings: {
                    quantity_calculation_method: 'amount_per_position',
                    amount_per_position: '250',
                },
                subscriptions: [{ account: 8, isManual: true }],
                signals: [
                    {
                        hoursAgo: 0.5,
                        action: 'buy',
                        ticker: 'SOL-USD',
                        trade: 'new',
                        sentBy: 'api',
                    },
                    {
                        hoursAgo: 48,
                        action: 'buy',
                        ticker: 'BTC-USD',
                        trade: 'rejected_by_user',
                    },
                ],
            },
            {
                name: 'By hand',
                description: 'For ideas that no rule finds.',
                style: 'discretionary',
                tickers: ['SPY', 'QQQ', 'NVDA'],
                subscriptions: [{ account: 1, isOff: true }],
            },
            {
                name: 'Euro overnight',
                tickers: ['EUR/USD'],
                isOff: true,
                subscriptions: [{ account: 9 }],
            },
            {
                name: 'Example ideas',
                description: 'Made by somebody else, who shared it.',
                tickers: ['MSFT'],
                isShared: true,
                subscriptions: [],
            },
        ],
    }
}

/** Two accounts after a day on which most went wrong. */
export const losers = (): Person => ({
    accounts: [
        {
            broker: 'alpaca',
            mode: 'paper',
            type: 'margin',
            cash: 30_000,
            lossToday: 6_400,
            positions: [
                losing('TSLA', 40),
                losing('NVDA', 60),
                losing('SPY', -12),
            ],
        },
        {
            broker: 'topstep',
            mode: 'paper',
            type: 'evaluation',
            cash: 48_900,
            lossToday: 1_950,
            positions: [losing(contractOf('MNQ'), 1)],
        },
    ],
})

/** A position that is a few percent under water. */
function losing(symbol: string, quantity: number) {
    const away = quantity > 0 ? 1.03 : 0.97

    return {
        symbol,
        quantity,
        averageEntryPrice: Number((priceAt(symbol) * away).toFixed(2)),
    }
}

const SIZES = [2_500, 10_000, 25_000, 50_000, 100_000, 250_000]

const ROUNDS = [1, 2, 3, 4]

/** Four accounts at each broker. */
export const crowd = (): Person => ({
    accounts: ROUNDS.flatMap(round =>
        BROKERS.map(({ slug, name, modes = ['paper', 'live'] }, i) => ({
            broker: slug,
            mode: modes[round % modes.length] ?? 'paper',
            name: `${name} ${round}`,
            cash: SIZES[(i + round) % SIZES.length] ?? 100_000,
        })),
    ),
})
