// The orders and the positions of an account, for any screen.
import type { AccountBook, HeldPosition } from '@traderspost/accounts'
import {
    aboutText,
    amountText,
    capitalized,
    priceOrNone,
    sizeOf,
    statusOf,
    wayOfSide,
} from '@traderspost/accounts/text'
import type { Order } from '@traderspost/sdk'
import { Pressable, StyleSheet, View } from 'react-native'
import { BrokerLogo } from './BrokerLogo'
import { Card, Row } from './parts'
import { C, colorOf, themed } from './theme'
import { Profit, Words } from './Words'

/** Whose the rows below are, and what can be done with all of them. */
const Owner = ({
    book: { account },
    action,
    onAll,
}: {
    book: AccountBook
    action: string
    onAll: (() => void) | null
}) => (
    <View style={styles.owner}>
        <BrokerLogo name={account.broker} size={20} />
        <Words look="small" numberOfLines={1} style={styles.grow}>
            {account.label}
        </Words>
        {onAll !== null && account.canTrade && account.enabled && (
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${action} in ${account.label}`}
                hitSlop={12}
                onPress={onAll}
            >
                <Words look="small" color={C.accent}>
                    {action}
                </Words>
            </Pressable>
        )}
    </View>
)

export const OrdersCard = ({
    book,
    orders,
    nameOf,
    onOrder,
    onCancelAll = null,
}: {
    book: AccountBook
    orders: Order[]
    /** What an order does, as "Stop loss". The type of the order without it. */
    nameOf?: (order: Order) => string
    onOrder: (order: Order) => void
    onCancelAll?: (() => void) | null
}) => (
    <Card>
        <Owner book={book} action="Cancel all" onAll={onCancelAll} />
        {orders.map(order => (
            <Row
                key={order.id}
                title={
                    <Words look="strong">
                        <Words
                            look="strong"
                            color={colorOf(wayOfSide(order.side))}
                        >
                            {capitalized(order.side)}
                        </Words>
                        {` ${sizeOf(order)} ${order.symbol}`}
                    </Words>
                }
                about={aboutText(order, nameOf?.(order))}
                rightAbout={statusOf(order)[0]}
                onPress={() => onOrder(order)}
            />
        ))}
    </Card>
)

export const PositionsCard = ({
    book,
    onPosition,
    onCloseAll = null,
}: {
    book: AccountBook
    onPosition: (position: HeldPosition) => void
    onCloseAll?: (() => void) | null
}) => (
    <Card>
        <Owner book={book} action="Close all" onAll={onCloseAll} />
        {[...book.positions.values()].map(position => (
            <PositionRow
                key={`${position.assetClass} ${position.symbol}`}
                book={book}
                position={position}
                onPress={() => onPosition(position)}
            />
        ))}
    </Card>
)

const PositionRow = ({
    book,
    position,
    onPress,
}: {
    book: AccountBook
    position: HeldPosition
    onPress: () => void
}) => {
    const { symbol, side, quantity, averageEntryPrice } = position

    return (
        <Row
            title={symbol}
            about={`${capitalized(side)} ${amountText(quantity)} at ${priceOrNone(averageEntryPrice)}`}
            right={<Profit look="strong" amount={book.profitOf(position)} />}
            rightAbout={priceOrNone(book.priceOf(position))}
            onPress={onPress}
        />
    )
}

const styles = themed(() =>
    StyleSheet.create({
        owner: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderColor: C.line,
        },
        grow: { flex: 1 },
    }),
)
