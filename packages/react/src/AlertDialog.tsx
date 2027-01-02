import type { Instrument, PriceAlerts } from '@traderspost/accounts'
import { alertText, priceText } from '@traderspost/accounts/text'
import { DialogTitle } from '@traderspost/ui/dialog'
import { cn } from 'cn'
import { useId, useState } from 'react'
import { Button, CloseButton } from './Button.tsx'
import { Dialog } from './Dialog.tsx'
import { NumberField } from './Field.tsx'
import { HEADER, PART, ROW, TITLE } from './looks.ts'
import { useStore } from './use-store.ts'

/** Sets a price alert on a symbol, and lists all that wait. */
export function AlertDialog({
    alerts,
    instrument,
    price,
    start = '',
    onClose,
}: {
    alerts: PriceAlerts
    instrument: Pick<Instrument, 'symbol' | 'assetClass'>
    /** Its price now, which says whether the alert waits for a rise or a fall. Null when it is not known: then none can be set. */
    price: number | null
    /** What the field starts with. */
    start?: string
    onClose: () => void
}) {
    useStore(alerts)
    const id = useId()
    const [typed, setTyped] = useState(start)
    const wanted = Number(typed.replace(',', '.'))
    const why =
        price === null
            ? `The price of ${instrument.symbol} is not known now.`
            : typed.trim() === ''
              ? ''
              : !(wanted > 0)
                ? 'Type a price.'
                : wanted === price
                  ? 'It is at that price now.'
                  : ''

    return (
        <Dialog isLight className="tp:w-100" onClose={onClose}>
            <header className={HEADER}>
                <DialogTitle className={TITLE}>
                    Price alert: {instrument.symbol}
                </DialogTitle>
                {price !== null && (
                    <span className="tp:text-muted-foreground">
                        {priceText(price)}
                    </span>
                )}
                <CloseButton label="Close the alerts" onClick={onClose} />
            </header>
            <form
                className="tp:mt-3 tp:grid tp:grid-cols-[1fr_auto] tp:items-end tp:gap-2"
                onSubmit={event => {
                    event.preventDefault()
                    if (
                        price !== null &&
                        alerts.add(instrument, wanted, price)
                    ) {
                        setTyped('')
                    }
                }}
            >
                <NumberField
                    label="Tell me when it trades at"
                    value={typed}
                    aria-describedby={`${id}-why`}
                    onChange={({ target }) => setTyped(target.value)}
                />
                <Button
                    look="main"
                    type="submit"
                    disabled={why !== '' || typed.trim() === ''}
                >
                    Set alert
                </Button>
            </form>
            <p
                id={`${id}-why`}
                role="status"
                className="tp:mx-0 tp:mt-1.5 tp:mb-0 tp:text-[13px] tp:text-muted-foreground"
            >
                {why || 'It works while this app is open, and sends no order.'}
            </p>
            {alerts.all.length > 0 && (
                <>
                    <h3 className={PART}>Waiting</h3>
                    {alerts.all.map(alert => (
                        <div
                            key={alert.id}
                            className={cn(ROW, 'tp:items-center')}
                        >
                            <span>
                                {alertText(alert)}
                                {alerts.priceOf(alert) === null && (
                                    <span className="tp:block tp:text-[12px] tp:text-muted-foreground">
                                        No live price yet
                                    </span>
                                )}
                            </span>
                            <CloseButton
                                label={`Remove the alert: ${alertText(alert)}`}
                                className="tp:mr-0"
                                onClick={() => alerts.remove(alert.id)}
                            />
                        </div>
                    ))}
                </>
            )}
        </Dialog>
    )
}
