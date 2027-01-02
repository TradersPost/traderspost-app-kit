import type { AccountBook } from '@traderspost/accounts'
import { positionText, priceOrNone } from '@traderspost/accounts/text'
import type { OrderFields, Ticket } from '@traderspost/orders'
import {
    type FormField,
    type FormRow,
    formOf,
    hasForm,
    sumsOf,
    warningText,
    whyText,
} from '@traderspost/orders/text'
import { cn } from 'cn'
import {
    type ComponentProps,
    type ReactNode,
    useId,
    useLayoutEffect,
    useRef,
} from 'react'
import { Button } from './Button.tsx'
import { Check, NumberField, SelectField, SideChoice } from './Field.tsx'
import { HINT } from './looks.ts'
import { Profit } from './Money.tsx'
import { useStore } from './use-store.ts'

/** Ticks come faster than anyone reads. */
const DRAW_MS = 50

interface OrderFormProps extends Omit<ComponentProps<'form'>, 'onSubmit'> {
    ticket: Ticket
    /** Of the account the order is for: what is held of it already is above the fields. */
    book: AccountBook
    /** Goes to allow the app to trade here. Without it there is no button for that. */
    onAllow?: () => void
    /** Said instead of why nothing can be ordered, when the app knows better. */
    why?: string
    /** Above the fields, as what is ordered and its price. */
    children?: ReactNode
}

/** The order form. It offers what the broker takes for what is ordered, and sends nothing: a `ReviewDialog` asks first. */
export function OrderForm({
    ticket,
    book,
    onAllow,
    why = whyText(ticket, book.account),
    children,
    className = '',
    ...rest
}: OrderFormProps) {
    useStore(ticket)
    useStore(book, DRAW_MS)
    const form = useRef<HTMLFormElement>(null)
    const { isReady, focus, held, fields } = ticket
    const isLoading = ticket.why === 'loading'
    // After the fields can be typed in, and each time it is asked for, also twice for the same one.
    useLayoutEffect(() => {
        if (focus !== null) {
            const field = form.current?.elements.namedItem(focus)
            if (field instanceof HTMLElement) {
                field.focus()
            }
            ticket.focus = isReady ? null : focus
        }
    })

    return (
        <form
            aria-label="Order form"
            {...rest}
            ref={form}
            className={cn('tp:tabular-nums', className)}
            onSubmit={event => {
                event.preventDefault()
                ticket.review()
            }}
        >
            {children}
            {held !== undefined && (
                <p className="tp:mx-0 tp:mt-0 tp:mb-3 tp:flex tp:justify-between tp:rounded-md tp:border-0 tp:border-l-3 tp:border-solid tp:border-link tp:bg-card tp:px-2.5 tp:py-2 tp:text-[13px]">
                    <span>
                        {positionText(held).replace(` ${held.symbol}`, '')} at{' '}
                        {priceOrNone(held.averageEntryPrice)}
                    </span>
                    <Profit amount={book.profitOf(held)} />
                </p>
            )}
            <p
                className="tp:mx-0 tp:mt-0 tp:mb-3 tp:text-muted-foreground tp:empty:absolute"
                role="status"
            >
                {isLoading ? <span className={HINT}>{why}</span> : why}
            </p>
            {ticket.why === 'not-allowed' && onAllow !== undefined && (
                <p className="tp:mx-0 tp:mt-0 tp:mb-3">
                    <Button look="link" onClick={onAllow}>
                        Sign in again to allow it
                    </Button>
                </p>
            )}
            {/* An empty form says nothing the line above it does not. */}
            {hasForm(ticket) && (
                <fieldset
                    className="tp:m-0 tp:grid tp:min-w-0 tp:gap-3 tp:border-0 tp:p-0 tp:disabled:opacity-60"
                    disabled={!isReady}
                >
                    {formOf(ticket).map(row => (
                        <Row key={row.key} row={row} ticket={ticket} />
                    ))}
                    <Sums ticket={ticket} />
                    <p
                        className="tp:m-0 tp:text-[13px] tp:text-wait tp:empty:absolute"
                        role="status"
                    >
                        {warningText(ticket)}
                    </p>
                    {/* An app whose form scrolls by itself can keep it in reach. */}
                    <div className="tp-form-end">
                        <Button
                            type="submit"
                            look={fields.side}
                            size="large"
                            className="tp:w-full"
                        >
                            Review {fields.side} order
                        </Button>
                    </div>
                </fieldset>
            )}
        </form>
    )
}

function Row({
    row: { fields, note },
    ticket,
}: {
    row: FormRow
    ticket: Ticket
}) {
    const noteId = useId()
    // The room for what an exit comes to is there once one of them comes to something.
    const hasWorth = fields.some(
        one => one.kind === 'number' && one.worth != null,
    )

    return (
        <div>
            <div className="tp:grid tp:auto-cols-fr tp:grid-flow-col tp:gap-2.5">
                {fields.map(field => (
                    <Field
                        key={field.name}
                        field={field}
                        hasWorth={hasWorth}
                        noteId={note === undefined ? undefined : noteId}
                        onChange={change => ticket.set(change)}
                    />
                ))}
            </div>
            {note !== undefined && (
                <p
                    id={noteId}
                    className="tp:mx-0 tp:mt-2 tp:mb-0 tp:text-[13px] tp:text-muted-foreground tp:empty:absolute tp:empty:m-0"
                    role="status"
                >
                    {note}
                </p>
            )}
        </div>
    )
}

function Field({
    field,
    hasWorth,
    noteId,
    onChange,
}: {
    field: FormField
    hasWorth: boolean
    noteId: string | undefined
    onChange: (change: Partial<OrderFields>) => void
}) {
    const worthId = useId()
    const set = (value: string | boolean) => onChange({ [field.name]: value })
    switch (field.kind) {
        case 'sides':
            return (
                <SideChoice
                    value={field.value}
                    options={field.options}
                    onChoose={set}
                />
            )
        case 'choice':
            return (
                <SelectField
                    label={field.label}
                    name={field.name}
                    value={field.value}
                    options={field.options}
                    onChange={({ target }) => set(target.value)}
                />
            )
        case 'check':
            return (
                <Check
                    label={field.label}
                    name={field.name}
                    checked={field.isOn}
                    onChange={({ target }) => set(target.checked)}
                />
            )
        case 'number':
            return (
                <div>
                    <NumberField
                        label={field.label}
                        name={field.name}
                        value={field.value}
                        required={field.isRequired}
                        placeholder={field.isRequired ? undefined : 'Optional'}
                        aria-describedby={
                            field.worth === undefined ? noteId : worthId
                        }
                        onChange={({ target }) => set(target.value)}
                    />
                    {field.worth !== undefined && (
                        <span
                            id={worthId}
                            className={cn(
                                'tp:block tp:px-0.5 tp:text-[13px]',
                                hasWorth && 'tp:min-h-5 tp:pt-0.5',
                            )}
                        >
                            {field.worth !== null && (
                                <Profit amount={field.worth} />
                            )}
                        </span>
                    )}
                </div>
            )
    }
}

function Sums({ ticket }: { ticket: Ticket }) {
    const sums = sumsOf(ticket)

    return (
        sums.length > 0 && (
            <dl className="tp:m-0 tp:grid tp:gap-1.5 tp:border-0 tp:border-t tp:border-solid tp:border-border tp:pt-3 tp:text-[13px]">
                {sums.map(([name, text]) => (
                    <div key={name} className="tp:flex tp:justify-between">
                        <dt className="tp:text-muted-foreground">{name}</dt>
                        <dd className="tp:m-0">{text}</dd>
                    </div>
                ))}
            </dl>
        )
    )
}
