// Backtests in English. An app with words of its own leaves this out.
import { messageOf } from '@traderspost/accounts'
import { plural } from '@traderspost/accounts/text'
import { resultText } from '@traderspost/analytics/text'
import type { Input, Refusal, Result } from '@traderspost/engine'
import { TradersPostError } from '@traderspost/sdk'
import type { Backtest } from './backtest.ts'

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
