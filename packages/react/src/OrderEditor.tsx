import type { AccountBook, Capabilities } from '@traderspost/accounts'
import { FIELD_NAMES, fieldText, fieldValue } from '@traderspost/accounts/text'
import { changeOf, type Trader } from '@traderspost/orders'
import type { Order } from '@traderspost/sdk'
import { type SubmitEvent, useEffect, useId, useRef, useState } from 'react'
import { AccountLine } from './AccountLine.tsx'
import { Button } from './Button.tsx'
import { Dialog } from './Dialog.tsx'
import { NumberField, SelectField } from './Field.tsx'
import { ACTIONS, TITLE } from './looks.ts'
import { OrderHead } from './OrderHead.tsx'

/** The form to change an open order with. It has what the broker lets change, and sends nothing: a `ReviewDialog` asks first. */
export function OrderEditor({
    order,
    book: { account },
    trader,
    capabilities,
    onClose,
}: {
    order: Order
    book: AccountBook
    trader: Trader
    capabilities: Capabilities
    onClose: () => void
}) {
    const id = useId()
    const [why, setWhy] = useState('')
    const form = useRef<HTMLFormElement>(null)
    useEffect(() => form.current?.querySelector('input')?.select(), [])
    const submit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault()
        const values = [...new FormData(event.currentTarget)].map(
            ([field, value]): [string, string] => [field, String(value)],
        )
        const change = changeOf(order, values)
        if (change === null) {
            setWhy('Nothing is changed yet.')
        } else {
            onClose()
            trader.modify(order, change)
        }
    }

    return (
        <Dialog id="edit" aria-labelledby={id} onClose={onClose}>
            <form ref={form} onSubmit={submit}>
                <h2 id={id} className={TITLE}>
                    Edit order
                </h2>
                <AccountLine account={account} />
                <p className="tp-head">
                    <OrderHead one={order} />
                </p>
                <div className="tp:mt-3.5 tp:grid tp:gap-3">
                    {capabilities.editable(account, order).map(field => {
                        const value = fieldValue(order, field)
                        const shared = {
                            label: FIELD_NAMES[field],
                            name: field,
                            defaultValue: value,
                        }
                        const durations = [
                            ...new Set([
                                value,
                                ...capabilities.durations(account, order),
                            ]),
                        ]

                        return field === 'timeInForce' ? (
                            <SelectField
                                key={field}
                                {...shared}
                                options={durations.map(one => [
                                    one,
                                    fieldText(field, one),
                                ])}
                            />
                        ) : (
                            <NumberField key={field} {...shared} required />
                        )
                    })}
                </div>
                <p
                    className="tp:mx-0 tp:mt-3 tp:mb-0 tp:text-wait tp:empty:mt-0"
                    role="alert"
                >
                    {why}
                </p>
                <div className={ACTIONS}>
                    <Button
                        size="large"
                        className="tp:flex-1"
                        onClick={onClose}
                    >
                        Go back
                    </Button>
                    <Button
                        type="submit"
                        look="main"
                        size="large"
                        className="tp:flex-2"
                    >
                        Review change
                    </Button>
                </div>
            </form>
        </Dialog>
    )
}
