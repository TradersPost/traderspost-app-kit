// Backtests in English. An app with words of its own leaves this out.
import { messageOf } from '@traderspost/accounts'
import { plural, priceText } from '@traderspost/accounts/text'
import { resultText } from '@traderspost/analytics/text'
import type {
    Findings,
    Goal,
    Input,
    Luck,
    Measures,
    Refusal,
    Result,
    TradeMeasures,
    WalkForward,
} from '@traderspost/engine'
import { TradersPostError } from '@traderspost/sdk'
import type { Backtest } from './backtest.ts'
import type { Forward } from './forward.ts'
import type { SentSignal } from './signals.ts'

/** Belongs to every result of a test that somebody sees. */
export const SIMULATED_TEXT =
    'Simulated on past prices. No order was sent. Real fills, costs and future prices will be different.'

const REFUSALS: Record<Refusal['reason'], string> = {
    'too many entries': 'as enough was open already',
    'not enough money': 'or made smaller, as the account could not pay for it',
    'no quantity': 'as the size came to less than one',
    'nothing to exit': 'as there was nothing to exit',
    'against the rules': 'or made smaller, as a rule of the account forbids it',
}

/** Why there is no result. */
export const testProblemText = (error: unknown): string =>
    error instanceof TradersPostError
        ? messageOf(error)
        : error instanceof Error
          ? error.message
          : String(error)

export const stateText = ({ state }: Backtest): string =>
    ({
        reading: 'Reading the bars',
        running: 'Running the strategy',
        ready: 'Done',
        failed: 'This did not work',
    })[state]

/** What the numbers alone do not tell. */
export function noteTexts({
    trades,
    open,
    refusals,
    isBroke,
    bars,
    detail,
}: Result): string[] {
    const made = open.reduce((total, { net }) => total + net, 0)
    const byReason = [...Map.groupBy(refusals, ({ reason }) => reason)]

    return [
        ...(isBroke
            ? ['The account ran out of money, and the test ended.']
            : []),
        ...(trades.length === 0 && open.length === 0
            ? [`No trade in ${plural(bars, 'bar')}.`]
            : []),
        ...(open.length > 0
            ? [
                  `${plural(open.length, 'trade')} still open at the end, at ${resultText(made)}. Only closed trades count above.`,
              ]
            : []),
        ...(trades.length > 0 && detail < 0.995
            ? [
                  `How the price moved inside of a bar is ${detail < 0.005 ? '' : `known for ${Math.round(100 * detail)}% of the bars, and `}guessed${detail < 0.005 ? '' : ' for the others'}. That matters when a stop and a target are both in one bar.`,
              ]
            : []),
        ...byReason.map(
            ([reason, some]) =>
                `${plural(some.length, 'order')} not filled, ${REFUSALS[reason]}.`,
        ),
    ]
}

/** The name of an input: its label, or its name in words, as "Slow length" of `slowLength`. */
export function inputText(name: string, { label }: Input): string {
    const words = name.replaceAll(/([a-z\d])([A-Z])/g, '$1 $2').toLowerCase()

    return label ?? `${words.charAt(0).toUpperCase()}${words.slice(1)}`
}

/** Belongs to every run that goes forward and that somebody sees. */
export const FORWARD_TEXT =
    'The strategy fills in a simulation at the live price. A broker fills at another price, and can refuse. A stop is only watched while this runs.'

/** Where a run that goes forward stands. */
export function forwardText({ state, link, error }: Forward): string {
    if (state === 'failed') {
        return testProblemText(error)
    }
    if (state !== 'running') {
        return state === 'starting' ? 'Starting' : 'Stopped'
    }
    if (error !== null) {
        return `The bars cannot be read, and are tried again. ${testProblemText(error)}`
    }

    return {
        connecting: 'Waiting for live bars',
        live: 'Running on live bars',
        lost: 'The live bars are lost, and nothing is sent until they are back',
        elsewhere: 'Another app took the live bars over, and nothing is sent',
        refused: 'The live bars were refused',
    }[link]
}

const askedText = ({ payload }: SentSignal): string => {
    if (payload === null) {
        return 'Nothing'
    }
    const { action, quantity, quantityType, ticker } = payload
    const amount =
        quantity === undefined
            ? ''
            : quantityType === 'percent_of_position'
              ? ` ${quantity}%`
              : ` ${quantity}`

    return `${action.charAt(0).toUpperCase()}${action.slice(1)}${amount} ${ticker}`
}

/** A signal in one line: "Buy 10 AAPL at 101.00: sent". */
export function sentText(signal: SentSignal): string {
    const { state, problem, order, price } = signal
    if (state === 'missed') {
        return `"${order}" filled in the simulation at ${priceText(price)} and was not sent, as it was late or its entry was not sent.`
    }
    const how = {
        sending: 'on its way',
        sent: 'sent',
        refused: `refused. ${problem}`,
        unclear: `unclear, it may have arrived. Look at your trades. ${problem}`,
    }[state]

    return `${askedText(signal)} at ${priceText(price)}: ${how}`
}

const NONE = '–'
/** Nothing has no sign. */
const moneyText = (value: number | null): string =>
    value === 0 ? '$0.00' : resultText(value)
const numberText = (value: number | null, digits = 2): string =>
    value === null
        ? NONE
        : new Intl.NumberFormat('en-US', {
              minimumFractionDigits: digits,
              maximumFractionDigits: digits,
              signDisplay: 'negative',
          })
              .format(value)
              .replace('-', '−')
/** As +12.3% or −4.5%. */
export const percentText = (value: number | null, digits = 1): string =>
    value === null
        ? NONE
        : `${Number(value.toFixed(digits)) > 0 ? '+' : ''}${numberText(value, digits)}%`
const partText = (value: number | null): string =>
    value === null ? NONE : `${numberText(100 * value, 1)}%`
const fallText = (value: number): string => `${numberText(value, 1)}%`
const daysText = (days: number): string => plural(Math.round(days), 'day')

/** One line of a table. */
export interface MeasureRow {
    name: string
    /** What it means, in a sentence. */
    about?: string
    values: string[]
}

/** The numbers of the trades, for all of them, the long ones and the short ones. */
export function tradeRows({ all, long, short }: Measures): MeasureRow[] {
    const row = (
        name: string,
        text: (of: TradeMeasures) => string,
        about?: string,
    ): MeasureRow => ({
        name,
        values: [all, long, short].map(text),
        ...(about !== undefined && { about }),
    })

    return [
        row('Net profit', ({ net }) => moneyText(net)),
        row('Won', ({ won }) => moneyText(won)),
        row('Lost', ({ lost }) => moneyText(lost)),
        row('Fees', ({ fees }) => moneyText(fees).replace('+', '')),
        row(
            'Profit factor',
            of => numberText(of.profitFactor),
            'What was won for each $1 that was lost',
        ),
        row('Trades', ({ trades }) => numberText(trades, 0)),
        row('Win rate', ({ winRate }) => partText(winRate)),
        row('Average trade', of => moneyText(of.average)),
        row(
            'Average trade in percent',
            of => percentText(of.averagePercent, 2),
            'Of what was put in',
        ),
        row('Average win', of => moneyText(of.averageWin)),
        row('Average loss', of => moneyText(of.averageLoss)),
        row('Best trade', ({ best }) => moneyText(best)),
        row('Worst trade', ({ worst }) => moneyText(worst)),
        row(
            'Part of the best trade',
            of => partText(of.bestPart),
            'Of all that was won. Near 100% the result hangs on one trade',
        ),
        row('Most wins in a row', of => numberText(of.mostWinsInARow, 0)),
        row('Most losses in a row', of => numberText(of.mostLossesInARow, 0)),
        row('Average bars in a trade', of => numberText(of.averageBars, 1)),
        row('Average bars in a win', of => numberText(of.averageBarsOfWins, 1)),
        row('Average bars in a loss', of =>
            numberText(of.averageBarsOfLosses, 1),
        ),
        row(
            'Average high of a trade',
            of => moneyText(of.averageHigh),
            'The most it made while it was open',
        ),
        row(
            'Average low of a trade',
            of => moneyText(of.averageLow),
            'The most it lost while it was open',
        ),
    ]
}

/** The numbers of the account, each with one value. */
export function accountRows(
    measures: Measures,
    { summary, mostInvested }: Result,
): MeasureRow[] {
    const { held, falls } = measures
    const row = (name: string, value: string, about?: string): MeasureRow => ({
        name,
        values: [value],
        ...(about !== undefined && { about }),
    })

    return [
        row('Return', percentText(summary.netPercent)),
        row(
            'Return a year',
            percentText(measures.yearly),
            'As if it went on like this. Needs 30 days',
        ),
        row(
            'Buying and holding',
            percentText(held.percent),
            'The same money in the symbol from the start, without costs',
        ),
        row(
            'Better than holding',
            percentText(summary.netPercent - held.percent),
        ),
        row(
            'Largest drawdown',
            fallText(summary.maxDrawdownPercent),
            'The deepest fall from a high, also inside of a bar',
        ),
        row('Largest drawdown of holding', fallText(held.maxDrawdownPercent)),
        row(
            'Average drawdown',
            measures.averageFallPercent === null
                ? NONE
                : fallText(measures.averageFallPercent),
        ),
        row('Longest time below a high', daysText(measures.longestFallDays)),
        row('Drawdowns', numberText(falls.length, 0)),
        row(
            'Sharpe ratio',
            numberText(measures.sharpe),
            'The return of a year for its ups and downs',
        ),
        row(
            'Sortino ratio',
            numberText(measures.sortino),
            'The same, with only the downs',
        ),
        row(
            'Calmar ratio',
            numberText(measures.calmar),
            'The return of a year for the largest drawdown',
        ),
        row(
            'Recovery factor',
            numberText(measures.recovery),
            'The profit for the largest drawdown',
        ),
        row(
            'Ulcer index',
            numberText(measures.ulcer),
            'How deep and how long it was below its highs',
        ),
        row(
            'Volatility a year',
            measures.volatility === null ? NONE : fallText(measures.volatility),
        ),
        row(
            'Alpha',
            percentText(measures.alpha),
            'What it made a year without going along with the price',
        ),
        row(
            'Beta',
            numberText(measures.beta),
            'How much it went along with the price: 1 is all of it',
        ),
        row(
            'Quality of the system',
            numberText(measures.sqn),
            'SQN: how even the trades are. Above 2 is good',
        ),
        row(
            'Chance that it was luck',
            partText(measures.luck),
            'For trades this good from a strategy that is worth nothing. Too low after trying many inputs',
        ),
        row(
            'Kelly',
            partText(measures.kelly),
            'The part of the money that would have grown the fastest. Far too much in practice',
        ),
        row('Time in the market', partText(summary.timeInMarket)),
        row('Trades a year', numberText(measures.tradesAYear, 0)),
        row('Most invested', moneyText(mostInvested).replace('+', '')),
    ]
}

/** What can make one set of inputs better than another. */
export const GOALS: [Goal, string][] = [
    ['net', 'Net profit'],
    ['sharpe', 'Sharpe ratio'],
    ['sortino', 'Sortino ratio'],
    ['calmar', 'Calmar ratio'],
    ['recovery', 'Recovery factor'],
    ['profitFactor', 'Profit factor'],
    ['sqn', 'Quality of the system'],
    ['winRate', 'Win rate'],
    ['smallDrawdown', 'Smallest drawdown'],
]

/** A score in the words of its goal. */
export function scoreText(goal: Goal, score: number | null): string {
    if (score === null) {
        return NONE
    }
    if (score === Infinity) {
        return 'No losses'
    }
    switch (goal) {
        case 'net':
            return resultText(score)
        case 'winRate':
            return partText(score)
        case 'smallDrawdown':
            return fallText(Math.abs(score))
        default:
            return numberText(score)
    }
}

/** Belongs to every list of inputs that were found. */
export const SEARCH_TEXT =
    'The best of many tries is partly luck. Choose inputs whose neighbors do well too, and see whether they hold when walking forward.'

/** Whether inputs hold on bars they were not found with. */
export function forwardTestText({ efficiency, windows }: WalkForward): string {
    const won = windows.filter(({ after }) => after.net > 0).length
    const count = `${won} of ${plural(windows.length, 'window')} made money on bars the inputs had not seen.`

    return efficiency === null
        ? `${count} The inputs made nothing even where they were found.`
        : `${count} They made ${Math.round(100 * efficiency)}% of what they made where they were found. ${
              efficiency >= 0.5
                  ? 'They hold.'
                  : 'That is little: the inputs fit the past too well.'
          }`
}

/** What was found, and what to do about it. */
export function findingTexts({
    isRepeatable,
    seesAhead,
    needsWarmUp,
}: Findings): string[] {
    return [
        ...(isRepeatable
            ? []
            : [
                  'The same bars give other trades each time. The strategy uses a clock, chance or something it keeps between runs.',
              ]),
        ...(seesAhead === null
            ? []
            : [
                  `It trades differently when it cannot see the later bars, for the first time on ${new Date(seesAhead).toISOString().slice(0, 10)}. It knows the future, and its result means nothing.`,
              ]),
        ...(needsWarmUp
            ? [
                  'Its first trades change with more bars before them. Start later, so that its indicators are ready.',
              ]
            : []),
    ]
}

/** How far the fan of a thousand other orders of the trades is spread. */
export const luckText = ({ runs, net, drawdown, chanceOfLoss }: Luck): string =>
    `The trades drawn again ${numberText(runs, 0)} times: ${percentText(net[5])} to ${percentText(net[95])} in 9 of 10, with a loss in ${partText(chanceOfLoss)}. The largest drawdown is ${fallText(drawdown[50])} in the middle, and more than ${fallText(drawdown[95])} in 1 of 20.`

/** The trades as a file for a spreadsheet. */
export function tradesCsv({ trades, instrument }: Result): string {
    const time = (at: number | undefined) =>
        at === undefined ? '' : new Date(at).toISOString()
    // What a spreadsheet would run as a formula stays text.
    const cell = (value: string | number) => {
        const text = String(value)
        const safe =
            typeof value === 'string' && /^[=+\-@\t\r]/.test(text)
                ? `'${text}`
                : text

        return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
    }

    return [
        [
            'Symbol',
            'Side',
            'Quantity',
            'Entry time',
            'Entry price',
            'Entry',
            'Exit time',
            'Exit price',
            'Exit',
            'Gross',
            'Fees',
            'Net',
            'Bars',
            'High',
            'Low',
        ],
        ...trades.map(trade => [
            trade.symbol ?? instrument.symbol,
            trade.side,
            trade.quantity,
            time(trade.entry.time),
            trade.entry.price,
            trade.entry.id,
            time(trade.exit?.time),
            trade.exit?.price ?? '',
            trade.exit?.id ?? '',
            trade.gross,
            trade.fees,
            trade.net,
            trade.bars,
            trade.best,
            trade.worst,
        ]),
    ]
        .map(row => row.map(cell).join(','))
        .join('\r\n')
}
