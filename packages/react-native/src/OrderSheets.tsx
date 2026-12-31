// Writing an order, all there is to know of one, and changing one that waits.
import {
    type AccountBook,
    type Capabilities,
    isWorking,
    linkedTo,
    type Store,
} from '@traderspost/accounts'
import {
    aboutText,
    capitalized,
    FIELD_NAMES,
    fieldText,
    fieldValue,
    filledText,
    momentText,
    orderFacts,
    orderHistory,
    priceOrNone,
    sizeOf,
    statusOf,
} from '@traderspost/accounts/text'
import { changeOf, type Ticket, type Trader } from '@traderspost/orders'
import { nameOf } from '@traderspost/orders/text'
import type { Order } from '@traderspost/sdk'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Button } from './Button'
import { NumberInput, Pick } from './fields'
import { isComplete, OrderForm } from './OrderForm'
import { AccountLine, Card, Fact, Heading, Row } from './parts'
import { Sheet } from './Sheet'
import { C, colorOf, themed } from './theme'
import { useStore } from './use-store'
import { Words } from './Words'

/** Writes an order. The form is an `OrderForm`, which can be beside something as well. */
export function OrderSheet({
    ticket,
    book,
    quote,
    onAllow,
    onClose,
}: {
    ticket: Ticket
    book: AccountBook
    /** Draws the price of the ticket again as it moves. */
    quote: Store
    onAllow?: (() => Promise<string>) | undefined
    onClose: () => void
}) {
    useStore(ticket)
    useStore(quote, 250)
    const { instrument, price } = ticket

    return (
        <Sheet
            // The code of a contract says little to a person.
            title={
                instrument.assetClass.includes('option')
                    ? instrument.about
                    : instrument.symbol
            }
            onClose={onClose}
            footer={<ReviewButton ticket={ticket} />}
        >
            <AccountLine account={book.account}>
                {price !== null && (
                    <Words look="strong">{priceOrNone(price)}</Words>
                )}
            </AccountLine>
            <OrderForm ticket={ticket} book={book} onAllow={onAllow} />
        </Sheet>
    )
}

export function ReviewButton({ ticket }: { ticket: Ticket }) {
    useStore(ticket)
    const { side } = ticket.fields

    return (
        <Button
            label={`Review ${side} order`}
            look={side === 'buy' ? 'buy' : 'sell'}
            isOff={!isComplete(ticket)}
            onPress={() => ticket.review()}
        />
    )
}

interface About {
    book: AccountBook
    order: Order
    trader: Trader
    capabilities: Capabilities
    onClose: () => void
}

/** All there is to know of an order. It changes as the order does. */
export function DetailsSheet({
    book,
    order: opened,
    trader,
    capabilities,
    onOrder,
    onSymbol,
    onEdit,
    onClose,
}: About & {
    /** Opens another order that belongs to it. */
    onOrder: (order: Order) => void
    onSymbol?: (order: Order) => void
    onEdit: (order: Order) => void
}) {
    useStore(book, 250)
    const { account } = book
    // The broker may have dropped it from its list by now.
    const order = book.orders.get(opened.id ?? '') ?? opened
    const isOpen = isWorking(order)
    const canTrade = isOpen && account.canTrade && account.enabled
    const [status, state] = statusOf(order)
    const linked = linkedTo(order, [...book.orders.values()])
    const hasFill = Number(order.filledQuantity) > 0
    const { symbol, side } = order
    const does = (one: Order) =>
        nameOf({ order: one, exit: trader.exitOf(one) })

    return (
        <Sheet title={`${does(order)} order`} onClose={onClose}>
            <AccountLine account={account} />
            <Words look="title">
                <Words
                    look="title"
                    color={colorOf(side === 'buy' ? 'up' : 'down')}
                >
                    {capitalized(side)}
                </Words>
                {` ${sizeOf(order)} ${symbol}`}
            </Words>
            <Fact
                name="Status"
                value={status}
                color={state === 'bad' ? C.down : undefined}
            />
            {!!order.rejectReason && (
                <View role="alert" style={styles.why}>
                    <Words>{order.rejectReason}</Words>
                </View>
            )}
            {(isOpen || hasFill) && (
                <Fact
                    name="Filled"
                    value={hasFill ? filledText(order) : 'Nothing yet'}
                />
            )}
            {hasFill && (
                <Fact
                    name="Average fill"
                    value={priceOrNone(order.averageFillPrice)}
                />
            )}
            {orderFacts(order).map(({ name, value }) => (
                <Fact key={name} name={name} value={value} />
            ))}
            <Heading>History</Heading>
            {orderHistory(order).map(({ name, at }) => (
                <Fact key={name} name={name} value={momentText(at)} />
            ))}
            {linked.length > 0 && (
                <>
                    <Heading>Orders with it</Heading>
                    <Card>
                        {linked.map(one => (
                            <Row
                                key={one.id}
                                title={`${capitalized(one.side)} ${sizeOf(one)} ${one.symbol}`}
                                about={aboutText(one, does(one))}
                                rightAbout={statusOf(one)[0]}
                                onPress={() => onOrder(one)}
                            />
                        ))}
                    </Card>
                </>
            )}
            {onSymbol !== undefined && (
                <Button
                    label={`About ${symbol}`}
                    look="plain"
                    onPress={() => onSymbol(order)}
                />
            )}
            {canTrade && capabilities.editable(account, order).length > 0 && (
                <Button
                    label="Change order"
                    look="plain"
                    onPress={() => onEdit(order)}
                />
            )}
            {canTrade && (
                <Button
                    label="Cancel order"
                    look="danger"
                    onPress={() => trader.cancel(order)}
                />
            )}
        </Sheet>
    )
}

/** What the broker lets change. It sends nothing: the question comes first. */
export function EditSheet({
    book,
    order,
    trader,
    capabilities,
    onClose,
}: About) {
    const { account } = book
    const fields = capabilities.editable(account, order)
    const [values, setValues] = useState(() =>
        Object.fromEntries(
            fields.map(field => [field, fieldValue(order, field)]),
        ),
    )
    const change = changeOf(order, Object.entries(values))
    const set = (field: string) => (value: string) =>
        setValues(before => ({ ...before, [field]: value }))

    return (
        <Sheet
            title="Change order"
            onClose={onClose}
            footer={
                <Button
                    label="Review change"
                    isOff={
                        change === null ||
                        fields.some(field => values[field]?.trim() === '')
                    }
                    onPress={() =>
                        change !== null && trader.modify(order, change)
                    }
                />
            }
        >
            <AccountLine account={account} />
            <Words look="strong">
                {`${capitalized(order.side)} ${sizeOf(order)} ${order.symbol}, ${aboutText(order).toLowerCase()}`}
            </Words>
            {fields.map(field => {
                const value = values[field] ?? ''

                return field === 'timeInForce' ? (
                    <Pick
                        key={field}
                        label={FIELD_NAMES[field]}
                        value={value}
                        options={[
                            ...new Set([
                                fieldValue(order, field),
                                ...capabilities.durations(account, order),
                            ]),
                        ].map(one => [one, fieldText(field, one)])}
                        onChange={set(field)}
                    />
                ) : (
                    <NumberInput
                        key={field}
                        label={FIELD_NAMES[field]}
                        value={value}
                        onChange={set(field)}
                    />
                )
            })}
        </Sheet>
    )
}

const styles = themed(() =>
    StyleSheet.create({
        why: {
            padding: 12,
            borderRadius: 10,
            borderLeftWidth: 3,
            borderColor: C.down,
            backgroundColor: C.page,
        },
    }),
)
