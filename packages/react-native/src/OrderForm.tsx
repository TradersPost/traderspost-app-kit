// The order form. What is in it and what may be ordered comes from the App Kit: this only draws it with the parts of a phone.
import type { AccountBook } from '@traderspost/accounts'
import { positionText, priceOrNone } from '@traderspost/accounts/text'
import type { Ticket } from '@traderspost/orders'
import {
    type FormField,
    formOf,
    hasForm,
    sumsOf,
    warningText,
    whyText,
} from '@traderspost/orders/text'
import { useState } from 'react'
import { Pressable, StyleSheet, Switch, View } from 'react-native'
import { Button } from './Button'
import { NumberInput, Pick } from './fields'
import { C, themed } from './theme'
import { useStore } from './use-store'
import { Profit, Words } from './Words'

/** Whether everything is there that the order needs. */
export const isComplete = (ticket: Ticket): boolean =>
    ticket.isReady &&
    formOf(ticket).every(({ fields }) =>
        fields.every(
            field =>
                field.kind !== 'number' ||
                !field.isRequired ||
                Number(field.value) > 0,
        ),
    )

/** The fields that this broker takes for this symbol, what the order costs, and what is held already. */
export function OrderForm({
    ticket,
    book,
    onAllow,
}: {
    ticket: Ticket
    book: AccountBook
    /** Signs in again with the right to trade in this account. Gives what went wrong, or empty. */
    onAllow?: (() => Promise<string>) | undefined
}) {
    useStore(ticket)
    useStore(book, 250)
    const why = whyText(ticket, book.account)
    const warning = warningText(ticket)
    const { held } = ticket

    return (
        <>
            {held !== undefined && (
                <View style={styles.held}>
                    <Words look="small" color={C.text}>
                        {positionText(held)} at{' '}
                        {priceOrNone(held.averageEntryPrice)}
                    </Words>
                    <Profit look="small" amount={book.profitOf(held)} />
                </View>
            )}
            {why !== '' && <Words color={C.muted}>{why}</Words>}
            {ticket.why === 'not-allowed' && onAllow !== undefined && (
                <Allow onAllow={onAllow} />
            )}
            {hasForm(ticket) && (
                <View
                    style={[styles.form, !ticket.isReady && styles.waits]}
                    pointerEvents={ticket.isReady ? 'auto' : 'none'}
                >
                    {formOf(ticket).map(({ key, fields, note }) => (
                        <View key={key} style={styles.group}>
                            <View style={styles.fields}>
                                {fields.map(field => (
                                    <Field
                                        key={field.name}
                                        field={field}
                                        onChange={value =>
                                            ticket.set({ [field.name]: value })
                                        }
                                    />
                                ))}
                            </View>
                            {!!note && <Words look="small">{note}</Words>}
                        </View>
                    ))}
                    <View>
                        {sumsOf(ticket).map(([name, text]) => (
                            <View key={name} style={styles.sum}>
                                <Words look="small">{name}</Words>
                                <Words look="small" color={C.text}>
                                    {text}
                                </Words>
                            </View>
                        ))}
                    </View>
                    {warning !== '' && (
                        <Words look="small" color={C.wait} role="alert">
                            {warning}
                        </Words>
                    )}
                </View>
            )}
        </>
    )
}

/** The person signs in again, and says on TradersPost that this app may use real money. */
function Allow({ onAllow }: { onAllow: () => Promise<string> }) {
    const [why, setWhy] = useState('')

    return (
        <>
            <Button
                label="Allow trading"
                onPress={async () => setWhy(await onAllow())}
            />
            {why !== '' && (
                <Words color={C.wait} role="alert">
                    {why}
                </Words>
            )}
        </>
    )
}

function Field({
    field,
    onChange,
}: {
    field: FormField
    onChange: (value: string | boolean) => void
}) {
    switch (field.kind) {
        case 'sides':
            return (
                <View
                    role="radiogroup"
                    accessibilityLabel={field.label}
                    style={styles.sides}
                >
                    {field.options.map(([value, text]) => (
                        <Pressable
                            key={value}
                            role="radio"
                            accessibilityLabel={text}
                            aria-checked={value === field.value}
                            onPress={() => onChange(value)}
                            style={[
                                styles.side,
                                value === field.value && {
                                    backgroundColor:
                                        value === 'buy' ? C.buy : C.sell,
                                },
                            ]}
                        >
                            <Words
                                look="strong"
                                color={value === field.value ? '#fff' : C.muted}
                            >
                                {text}
                            </Words>
                        </Pressable>
                    ))}
                </View>
            )
        case 'choice':
            return <Pick {...field} onChange={onChange} />
        case 'check':
            return (
                <View style={styles.check}>
                    <Words style={styles.grow}>{field.label}</Words>
                    <Switch
                        accessibilityLabel={field.label}
                        value={field.isOn}
                        onValueChange={onChange}
                        trackColor={{ true: C.button, false: C.line }}
                        thumbColor="#fff"
                    />
                </View>
            )
        case 'number':
            return (
                <NumberInput
                    label={field.label}
                    value={field.value}
                    placeholder={field.isRequired ? '' : 'Optional'}
                    worth={field.worth}
                    onChange={onChange}
                />
            )
    }
}

const styles = themed(() =>
    StyleSheet.create({
        held: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            padding: 12,
            borderRadius: 10,
            backgroundColor: C.page,
            borderLeftWidth: 3,
            borderColor: C.accent,
        },
        form: { gap: 16 },
        waits: { opacity: 0.5 },
        group: { gap: 6 },
        fields: { flexDirection: 'row', gap: 12 },
        grow: { flex: 1 },
        sides: {
            flex: 1,
            flexDirection: 'row',
            borderRadius: 12,
            padding: 3,
            backgroundColor: C.page,
        },
        side: {
            flex: 1,
            height: 42,
            borderRadius: 10,
            alignItems: 'center',
            justifyContent: 'center',
        },
        check: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
        sum: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            paddingVertical: 3,
        },
    }),
)
