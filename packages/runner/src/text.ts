// Backtests in English. An app with words of its own leaves this out.
import { messageOf } from '@traderspost/accounts'
import { plural, priceText } from '@traderspost/accounts/text'
import { resultText } from '@traderspost/analytics/text'
import type { Input, Refusal, Result } from '@traderspost/engine'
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
