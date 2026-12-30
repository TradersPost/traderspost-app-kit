// The buttons of one-tap trading, in English and in order, for any framework to draw.

import type { Account, Instrument } from '@traderspost/accounts'
import { amountText } from '@traderspost/accounts/text'
import type { QuickAction, QuickTrader } from './quick.ts'
import { notQuickText } from './text.ts'

export interface TapButton {
    action: QuickAction
    label: string
    /** What a tap does now. */
    about: string
    /** Why it does nothing now, or empty. */
    why: string
    isBusy: boolean
}

interface Tapped {
    account: Account
    instrument: Instrument
    /** Of an entry, as text. */
    quantity: string
    /** Why your app does not want an entry now, or empty. */
    whyNot?: (action: QuickAction) => string
}

/** The four buttons of a `QuickTrader`. */
export function tapButtons(
    quick: QuickTrader,
    { account, instrument, quantity, whyNot = () => '' }: Tapped,
): TapButton[] {
    const { position, now, isFlattening } = quick
    const busy = now?.step === 'filling' ? 'Waiting for the fill' : 'Sending'
    const button = (
        action: QuickAction,
        label: string,
        about: string,
    ): TapButton => {
        const isBusy = now?.action === action

        return {
            action,
            label,
            about: isBusy ? busy : about,
            why:
                notQuickText(
                    quick.whyNot(action, quantity),
                    account,
                    instrument.symbol,
                ) || whyNot(action),
            isBusy,
        }
    }

    return [
        button('buy', 'Buy', `${quick.sizeOf('buy', quantity)} at market`),
        button('sell', 'Sell', `${quick.sizeOf('sell', quantity)} at market`),
        button(
            'reverse',
            'Reverse',
            // While they are off, it is not known here what is held.
            quick.armed === null
                ? 'Turn the position around'
                : position === undefined
                  ? 'Nothing held'
                  : `To ${position.side === 'long' ? 'short' : 'long'} ${amountText(position.quantity)}`,
        ),
        {
            ...button(
                'flatten',
                'Flatten',
                isFlattening ? 'Getting out' : 'Cancel orders and close',
            ),
            isBusy: isFlattening,
        },
    ]
}

/** Why some of the buttons do nothing, in a line below them: a disabled button has no tooltip on a phone. Empty while they work or are off. */
export function whyNoTap(quick: QuickTrader, buttons: TapButton[]): string {
    if (quick.armed === null || quick.now !== null || quick.isFlattening) {
        return ''
    }
    const whyOf = (wanted: QuickAction) =>
        buttons.find(({ action }) => action === wanted)?.why ?? ''
    const [buy, sell, reverse] = [whyOf('buy'), whyOf('sell'), whyOf('reverse')]
    const about = (label: string, why: string) =>
        why === '' ? '' : `${label}: ${why}`

    return [
        ...(buy === sell ? [buy] : [about('Buy', buy), about('Sell', sell)]),
        quick.position === undefined || reverse === buy ? '' : reverse,
    ]
        .filter(Boolean)
        .join(' ')
}
