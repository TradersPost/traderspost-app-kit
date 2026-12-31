import {
    type Instrument,
    isSameInstrument,
    type Watchlist,
} from '@traderspost/accounts'
import { changeText, priceOrNone } from '@traderspost/accounts/text'
import { Pressable, StyleSheet, View } from 'react-native'
import { Card, Empty, Row } from './parts'
import { C, colorOf } from './theme'
import { useStore } from './use-store'
import { Words } from './Words'

/** The symbols of the watchlist with their prices. A tap charts one. */
export function WatchlistCard({
    watchlist,
    chosen = null,
    onSymbol,
}: {
    watchlist: Watchlist
    /** The symbol that is charted, which stands out. */
    chosen?: Instrument | null
    onSymbol: (instrument: Instrument) => void
}) {
    useStore(watchlist, 250)
    const { symbols } = watchlist
    if (symbols.length === 0) {
        return <Empty>Add the symbols you want to keep an eye on.</Empty>
    }

    return (
        <Card>
            {symbols.map(one => {
                const price = watchlist.priceOf(one)
                const change = watchlist.changeOf(one)

                return (
                    <View
                        key={`${one.assetClass} ${one.symbol}`}
                        style={styles.line}
                    >
                        <View style={styles.grow}>
                            <Row
                                title={
                                    <Words
                                        look="strong"
                                        color={
                                            chosen !== null &&
                                            isSameInstrument(one, chosen)
                                                ? C.accent
                                                : C.text
                                        }
                                    >
                                        {one.symbol}
                                    </Words>
                                }
                                about={`${one.about}${watchlist.isDelayed(one) ? ' (delayed)' : ''}`}
                                right={
                                    price === null && watchlist.isLoading(one)
                                        ? '…'
                                        : priceOrNone(price)
                                }
                                rightAbout={
                                    price !== null &&
                                    change !== null && (
                                        <Words
                                            look="small"
                                            color={colorOf(change.way, C.muted)}
                                        >
                                            {changeText({ ...change, price })}
                                        </Words>
                                    )
                                }
                                onPress={() => onSymbol(one)}
                            />
                        </View>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Remove ${one.symbol}`}
                            hitSlop={8}
                            style={styles.remove}
                            onPress={() => watchlist.remove(one)}
                        >
                            <Words color={C.muted}>✕</Words>
                        </Pressable>
                    </View>
                )
            })}
        </Card>
    )
}

const styles = StyleSheet.create({
    line: { flexDirection: 'row', alignItems: 'center' },
    grow: { flex: 1 },
    remove: { width: 36, height: 44, justifyContent: 'center' },
})
