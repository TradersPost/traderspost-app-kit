// What a fill of the simulation becomes at TradersPost: a signal to a strategy, as an alert of TradingView would send it.
import {
    type Instrument,
    mayHaveBeenSent,
    messageOf,
} from '@traderspost/accounts'
import type { Side } from '@traderspost/engine'
import {
    type SignalPayload,
    type TradersPostClient,
    TradersPostError,
} from '@traderspost/sdk'

export interface SentSignal {
    /** Counts up from 1. */
    number: number
    /** When it was decided. */
    at: number
    /** The id of the order that filled. */
    order: string
    price: number
    /** Null for what came too late to be sent, or was of a position that was never opened. */
    payload: SignalPayload | null
    /** `unclear`: no answer came back, so it may have arrived. That one is never sent a second time. */
    state: 'sending' | 'sent' | 'refused' | 'unclear' | 'missed'
    /** Its name at TradersPost. The trades it makes have it too. */
    signalId: string | null
    problem: string | null
}

/** TradersPost would not take the signals. */
export class TargetError extends Error {}
/** The signals would trade with real money, and nobody said that they may. */
export class LiveMoneyError extends Error {}

const sideOf = (size: number): Side | null =>
    size > 0 ? 'long' : size < 0 ? 'short' : null
const written = (value: number): string => String(Number(value.toFixed(8)))

type Asked = Pick<
    SignalPayload,
    'action' | 'sentiment' | 'quantity' | 'quantityType'
>

/**
 * What to ask for when the position of the simulation goes from `before` to `after`, both below zero when short. `told` is the side TradersPost
 * was told of. What is late never opens or adds, as the price is another one by now, but it always gets out.
 */
export function askedFor({
    before,
    after,
    told,
    isLate,
    assetClass,
}: {
    before: number
    after: number
    told: Side | null
    isLate: boolean
    assetClass: Instrument['assetClass']
}): Asked | null {
    const was = sideOf(before)
    const side = sideOf(after)
    if (side !== null && side !== was) {
        if (isLate) {
            return told === null || told === side ? null : { action: 'exit' }
        }

        return {
            action: side === 'long' ? 'buy' : 'sell',
            sentiment: side === 'long' ? 'bullish' : 'bearish',
            quantity: written(Math.abs(after)),
        }
    }
    if (told === null) {
        return null
    }
    if (side === null) {
        return { action: 'exit' }
    }
    if (told !== side) {
        return null
    }
    const change = Math.abs(after) - Math.abs(before)
    if (change > 0) {
        return isLate ? null : { action: 'add', quantity: written(change) }
    }

    // A part, as the account may trade another size than the simulation. For futures TradersPost takes only a number of contracts.
    return assetClass === 'futures'
        ? { action: 'exit', quantity: written(-change) }
        : {
              action: 'exit',
              quantity: String(
                  Number(((-100 * change) / Math.abs(before)).toFixed(4)),
              ),
              quantityType: 'percent_of_position',
          }
}

/** The side TradersPost knows of once it has this. */
export const toldBy = (
    { action, quantity }: Asked,
    told: Side | null,
): Side | null =>
    action === 'buy'
        ? 'long'
        : action === 'sell'
          ? 'short'
          : action === 'exit' && quantity === undefined
            ? null
            : told

/** Asks what a signal would do, and sends nothing. Gives how many subscriptions of the strategy would trade it by themselves. */
export async function checkTarget(
    client: TradersPostClient,
    strategyId: string,
    ticker: Instrument,
    { allowLive }: { allowLive: boolean },
): Promise<number> {
    const { valid, errors, plan } = await client.signals.previewSubmit({
        body: {
            strategyId,
            payload: {
                ticker: ticker.symbol,
                action: 'buy',
                sentiment: 'bullish',
                quantity: '1',
            },
        },
    })
    if (!valid || plan === null) {
        throw new TargetError(
            errors.map(({ description }) => description).join(' ') ||
                'TradersPost would not take the signals.',
        )
    }
    if (!allowLive && plan.subscriptionModes.includes('live')) {
        throw new LiveMoneyError(
            `The strategy "${plan.strategyName}" trades with real money. Allow that, or choose a strategy with paper accounts only.`,
        )
    }

    return plan.subscriptions.filter(({ autoSubmit }) => autoSubmit === true)
        .length
}

/** Sends it. It never throws: what went wrong is in the answer. `canRepeat` when TradersPost certainly did not take it, and can later. */
export async function send(
    client: TradersPostClient,
    strategyId: string,
    payload: SignalPayload,
    key: string,
): Promise<{
    answer: Pick<SentSignal, 'state' | 'signalId' | 'problem'>
    canRepeat: boolean
}> {
    try {
        const { signalId } = await client.signals.submit({
            body: { strategyId, payload },
            idempotencyKey: key,
        })

        return {
            answer: { state: 'sent', signalId, problem: null },
            canRepeat: false,
        }
    } catch (error) {
        return {
            answer: {
                state: mayHaveBeenSent(error) ? 'unclear' : 'refused',
                signalId: null,
                problem: messageOf(error),
            },
            canRepeat: error instanceof TradersPostError && error.retryable,
        }
    }
}
