import {
    type Signal,
    type Signals,
    VOICES,
    type Voice,
} from '@traderspost/accounts'
import { useLayoutEffect, useRef } from 'react'
import { Button, CloseButton } from './Button.tsx'
import { Check, SelectField } from './Field.tsx'
import { NEWS } from './place.ts'
import { useStore } from './use-store.ts'

/**
 * What `Signals` tell, in the corner of the page and over everything until the person goes on: an order that filled, or a price that was reached. Put it there once. Not the toasts of
 * `@traderspost/ui`: those keep a list of their own, and are below a dialog and behind a chart that fills the screen, when a fill has to be seen.
 */
export function SignalToasts({
    signals,
    onSymbol,
}: {
    signals: Signals
    /** Shows the symbol of one, as its chart. */
    onSymbol?: (instrument: NonNullable<Signal['instrument']>) => void
}) {
    useStore(signals)
    const place = useRef<HTMLDivElement>(null)
    const newest = signals.all[0]?.id
    // A new one is over everything, until the person does something else: what that opens, as a menu or a dialog, is over the news then.
    useLayoutEffect(() => {
        const node = place.current
        if (node === null || newest === undefined) {
            return undefined
        }
        const over = new AbortController()
        const stepBack = () => {
            over.abort()
            node.hidePopover?.()
        }
        const onUse = ({ target }: Event) => {
            // Behind what fills the screen nobody would see it.
            if (
                document.fullscreenElement === null &&
                !(target instanceof Node && node.contains(target))
            ) {
                stepBack()
            }
        }
        node.showPopover?.()
        for (const use of ['pointerdown', 'keydown']) {
            document.addEventListener(use, onUse, {
                capture: true,
                signal: over.signal,
            })
        }

        return () => {
            if (!over.signal.aborted) {
                stepBack()
            }
        }
    }, [newest])

    return (
        <div
            ref={place}
            className={NEWS}
            popover="manual"
            role="status"
            // Said by itself already, but a dialog of `@traderspost/ui` hides all that has not got this.
            aria-live="polite"
            aria-label="News of your orders and alerts"
        >
            {signals.all.map(({ id, kind, title, text, instrument }) => (
                <div key={id} className="tp-signal" data-kind={kind}>
                    <strong>{title}</strong>
                    <p>
                        {text}
                        {onSymbol !== undefined && instrument !== undefined && (
                            <>
                                {' '}
                                <Button
                                    look="link"
                                    onClick={() => onSymbol(instrument)}
                                >
                                    Show {instrument.symbol}
                                </Button>
                            </>
                        )}
                    </p>
                    <CloseButton
                        label={`Dismiss: ${title}`}
                        className="tp:m-0 tp:self-start"
                        onClick={() => signals.dismiss(id)}
                    />
                </div>
            ))}
        </div>
    )
}

/** Turns the sound and the notifications of the system on and off, and lets the person choose a voice, which is heard at once. */
export function SignalSettings({ signals }: { signals: Signals }) {
    useStore(signals)

    return (
        <div className="tp:grid tp:gap-2">
            <Check
                label="Sound when an order fills or a price is reached"
                checked={signals.hasSound}
                onChange={({ target }) => signals.setSound(target.checked)}
            />
            <Check
                label={
                    signals.canNotify
                        ? 'Notify me when this page is not in front'
                        : 'This browser does not allow notifications here'
                }
                checked={signals.hasNotifications}
                disabled={!signals.canNotify}
                onChange={({ target }) =>
                    signals.setNotifications(target.checked)
                }
            />
            <SelectField
                label="Voice that says “Order filled”"
                options={[
                    ['', 'None'],
                    ...VOICES.map(
                        ({ id, name, about }) =>
                            [id, `${name} (${about})`] as [string, string],
                    ),
                ]}
                value={signals.voice ?? ''}
                onChange={({ target }) =>
                    signals.setVoice((target.value || null) as Voice | null)
                }
            />
        </div>
    )
}
