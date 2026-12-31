import {
    type AccountBook,
    type HeldPosition,
    isSameInstrument,
} from '@traderspost/accounts'
import {
    percentText,
    positionText,
    priceOrNone,
} from '@traderspost/accounts/text'
import type { PositionAction, Trader } from '@traderspost/orders'
import { actionText } from '@traderspost/orders/text'
import { StyleSheet, View } from 'react-native'
import { Button } from './Button'
import { AccountLine, Fact } from './parts'
import { Sheet } from './Sheet'
import { C } from './theme'
import { useStore } from './use-store'
import { Profit, Words } from './Words'

/** A position as its price moves, and what can be done with it. */
export function PositionSheet({
    book,
    position: opened,
    trader,
    actionsOf,
    onChart,
    onSymbol,
    onClose,
}: {
    book: AccountBook
    position: HeldPosition
    /** Without one it can only be looked at. */
    trader?: Trader | null
    /** What can be done besides closing it, as `PositionActions` gives it. */
    actionsOf?: (position: HeldPosition) => PositionAction[]
    onChart?: () => void
    onSymbol?: () => void
    onClose: () => void
}) {
    useStore(book, 250)
    const { account } = book
    // It may have changed or closed since.
    const position = [...book.positions.values()].find(one =>
        isSameInstrument(one, opened),
    )
    const { symbol } = opened
    const price = position === undefined ? null : book.priceOf(position)

    return (
        <Sheet
            title={
                position === undefined
                    ? `${symbol} is closed`
                    : positionText(position)
            }
            onClose={onClose}
        >
            <AccountLine account={account} />
            {position !== undefined && (
                <>
                    <View style={styles.line}>
                        <Profit
                            look="huge"
                            amount={book.profitOf(position)}
                            style={styles.grow}
                        />
                        <Words color={C.muted}>
                            {percentText(position, price)}
                        </Words>
                    </View>
                    <Fact
                        name="Average price"
                        value={priceOrNone(position.averageEntryPrice)}
                    />
                    <Fact name="Last price" value={priceOrNone(price)} />
                </>
            )}
            {onChart !== undefined && (
                <Button label="Show the chart" look="plain" onPress={onChart} />
            )}
            {onSymbol !== undefined && (
                <Button
                    label={`About ${symbol}`}
                    look="plain"
                    onPress={onSymbol}
                />
            )}
            {trader != null &&
                position !== undefined &&
                account.canTrade &&
                account.enabled && (
                    <>
                        {actionsOf?.(position).map(action => {
                            const [label, why] = actionText(action)

                            return (
                                <View key={action.kind} style={styles.group}>
                                    <Button
                                        label={label}
                                        look="plain"
                                        isOff={action.why !== null}
                                        onPress={action.run}
                                    />
                                    {why !== '' && (
                                        <Words look="small">{why}</Words>
                                    )}
                                </View>
                            )
                        })}
                        <Button
                            label="Close position"
                            look="danger"
                            onPress={() => trader.close(position)}
                        />
                    </>
                )}
        </Sheet>
    )
}

const styles = StyleSheet.create({
    line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    grow: { flex: 1 },
    group: { gap: 8 },
})
