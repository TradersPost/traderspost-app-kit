import type { Account, Instrument } from '@traderspost/accounts'
import { amountText } from '@traderspost/accounts/text'
import type { QuickAction, QuickTrader } from '@traderspost/orders'
import { notQuickText, tapButtons, whyNoTap } from '@traderspost/orders/text'
import type { OrderSide } from '@traderspost/sdk'
import { cn } from 'cn'
import { Button } from './Button.tsx'
import { NumberField } from './Field.tsx'
import { useStore } from './use-store.ts'

type Exits = Parameters<QuickTrader['enter']>[2]

const TAPS: Record<QuickAction, string> = {
    buy: 'tp:min-h-26 tp:max-wide:min-h-22',
    sell: 'tp:min-h-26 tp:max-wide:min-h-22',
    reverse:
        'tp:min-h-16 tp:border-edge tp:bg-secondary tp:hover:bg-secondary/80',
    flatten:
        'tp:min-h-16 tp:bg-foreground tp:text-background tp:hover:bg-foreground/85 tp:hover:text-background',
}
const isEntry = (action: QuickAction): action is OrderSide =>
    action === 'buy' || action === 'sell'

/** Four large buttons: buy, sell, reverse and flatten. Each sends at once while one-tap trading is on, and says why it does nothing otherwise. */
export function TapButtons({
    quick,
    account,
    instrument,
    quantity,
    exitsOf = () => ({}),
    whyNot = () => '',
}: {
    quick: QuickTrader
    account: Account
    instrument: Instrument
    /** Of an entry, as text. */
    quantity: string
    /** The stop loss and the take profit to send with an entry. */
    exitsOf?: (side: OrderSide) => Exits
    /** Why your app does not want an entry now, or empty. */
    whyNot?: (action: QuickAction) => string
}) {
    useStore(quick, 50)
    const taps = () =>
        tapButtons(quick, { account, instrument, quantity, whyNot })
    const buttons = taps()
    const tap = (action: QuickAction) => {
        // Drawn a moment ago: what counts is now.
        if (taps().find(one => one.action === action)?.why !== '') {
            return
        }
        if (isEntry(action)) {
            quick.enter(action, quantity, exitsOf(action))
        } else if (action === 'reverse') {
            quick.reverse()
        } else {
            quick.flatten()
        }
    }

    return (
        <div className="tp:grid tp:grid-cols-2 tp:gap-2">
            {buttons.map(({ action, label, about, why, isBusy }) => (
                <Button
                    key={action}
                    look={isEntry(action) ? action : 'bare'}
                    size="none"
                    disabled={why !== ''}
                    title={why}
                    data-busy={isBusy || undefined}
                    className={cn(
                        TAPS[action],
                        // A fast second tap is a tap, not a zoom.
                        'tp:grid tp:touch-manipulation tp:content-center tp:justify-items-center tp:gap-0.5 tp:rounded-xl tp:p-2 tp:text-[length:inherit] tp:active:scale-98',
                        // The pointer still shows why it is off.
                        'tp:disabled:pointer-events-auto tp:disabled:cursor-default',
                        isBusy
                            ? 'tp:disabled:opacity-80'
                            : 'tp:disabled:opacity-35',
                    )}
                    onClick={() => tap(action)}
                >
                    <strong
                        className={
                            isEntry(action)
                                ? 'tp:text-[28px] tp:tracking-[-0.02em]'
                                : 'tp:text-[18px]'
                        }
                    >
                        {label}
                    </strong>
                    <span className="tp:text-[12px] tp:tabular-nums">
                        {about}
                    </span>
                </Button>
            ))}
            <p className="tp:col-span-full tp:m-0 tp:text-[13px] tp:text-muted-foreground tp:empty:hidden">
                {whyNoTap(quick, buttons)}
            </p>
        </div>
    )
}

const BOX =
    'tp:m-0 tp:gap-3 tp:rounded-xl tp:border tp:border-solid tp:bg-card tp:p-3'

/** Turns one-tap trading on, after it says what that means, and off. This is the only question before an order. */
export function TapSwitch({
    quick,
    account,
    instrument,
    max,
    onMax,
    onArm,
    onAllow,
}: {
    quick: QuickTrader
    account: Account
    instrument: Instrument
    /** The largest position, as it is typed. */
    max: string
    onMax: (max: string) => void
    /** It was turned on. */
    onArm?: () => void
    /** Signs in again to be allowed to trade. Without it there is no button for that. */
    onAllow?: () => void
}) {
    useStore(quick, 50)
    const isLive = account.mode === 'live'
    const largest = Number(max)
    const why = quick.whyNotFor(instrument)
    if (quick.armed !== null && !quick.isUnclear) {
        return (
            <div
                className={cn(
                    BOX,
                    'tp:flex tp:items-center tp:justify-between',
                    isLive ? 'tp:border-down' : 'tp:border-link',
                )}
            >
                <p className="tp:m-0">
                    <strong>One-tap trading is on</strong>
                    {isLive ? ' with real money' : ''}. At most{' '}
                    {amountText(quick.armed.max)} {instrument.symbol}, long or
                    short.
                </p>
                <Button className="tp:flex-none" onClick={() => quick.disarm()}>
                    Turn off
                </Button>
            </div>
        )
    }

    return (
        <form
            className={cn(
                BOX,
                // Below each other where the button has no room for its words.
                'tp:flex tp:flex-wrap tp:items-end tp:border-border',
            )}
            aria-label="One-tap trading"
            onSubmit={event => {
                event.preventDefault()
                quick.arm(instrument, largest)
                onArm?.()
            }}
        >
            <p className="tp:basis-full tp:m-0">
                {quick.isUnclear
                    ? 'An order got no answer, so the broker may have it. Check your position and orders before you turn one-tap trading on again.'
                    : 'Each tap sends a market order at once. Nothing asks you again.'}
            </p>
            <div className="tp:flex-[1_1_7rem]">
                <NumberField
                    label="Largest position"
                    value={max}
                    onChange={({ target }) => onMax(target.value.trim())}
                />
            </div>
            <Button
                type="submit"
                look={isLive ? 'danger' : 'main'}
                className="tp:min-h-10 tp:flex-[2_1_12rem]"
                disabled={why !== null || !(largest > 0)}
            >
                {isLive
                    ? 'Turn on one-tap trading with real money'
                    : 'Turn on one-tap trading'}
            </Button>
            {why !== null && why !== 'nothing' && (
                <p className="tp:basis-full tp:m-0 tp:text-[13px] tp:text-muted-foreground">
                    {notQuickText(why, account, instrument.symbol)}{' '}
                    {why === 'not-allowed' && onAllow !== undefined && (
                        <Button look="link" onClick={onAllow}>
                            Allow it
                        </Button>
                    )}
                </p>
            )}
        </form>
    )
}
