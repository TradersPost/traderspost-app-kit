import {
    type AccountBook,
    type HeldPosition,
    type Instrument,
    keyOfPosition,
    type Watchlist,
} from '@traderspost/accounts'
import {
    aboutText,
    capitalized,
    changeText,
    positionText,
    priceText,
    sizeOf,
    statusOf,
} from '@traderspost/accounts/text'
import { rangeOf, type SymbolDetails } from '@traderspost/chart/prices'
import {
    marketText,
    spreadFacts,
    symbolFacts,
    symbolText,
} from '@traderspost/chart/text'
import type { Order } from '@traderspost/sdk'
import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { Button } from './Button'
import { Card, Fact, Heading, Row } from './parts'
import { Sheet } from './Sheet'
import { C, colorOf, themed } from './theme'
import { useStore } from './use-store'
import { Profit, Words } from './Words'

/** All there is to know of a symbol: its price as it moves, its day and its year, what it is, and what the account has in it. */
export function AboutSheet({
    details,
    watchlist = null,
    book = null,
    nameOf,
    onChart,
    onPosition,
    onOrder,
    onClose,
}: {
    details: SymbolDetails
    /** With it the symbol can be put on the watchlist. */
    watchlist?: Watchlist | null
    onChart?: (instrument: Instrument) => void
    onClose: () => void
} & Partial<Omit<InAccount, 'details' | 'book'>> & {
        /** The account whose position and orders in it are shown. */
        book?: AccountBook | null
    }) {
    useStore(details, 250)
    useEffect(() => details.open(), [details])
    const { price, change, days, isLoading, hasDays } = details
    const { symbol, assetClass } = details
    const today = days.at(-1)
    /** What is not known is on its way, or there is none. */
    const orNone = (value: string | null) => value ?? (isLoading ? null : '–')
    const about = {
        symbol,
        assetClass,
        about: details.ticker?.description ?? details.about,
    }

    return (
        <Sheet title={symbol} onClose={onClose}>
            <Words color={C.muted}>{symbolText(details) ?? '…'}</Words>
            <View style={styles.now}>
                <Words look="huge">
                    {orNone(price === null ? null : priceText(price)) ?? '…'}
                </Words>
                {price !== null &&
                    change !== null &&
                    change.before !== null && (
                        <Words color={colorOf(change.way, C.muted)}>
                            {changeText({ ...change, price })}
                        </Words>
                    )}
            </View>
            <Words look="small">{marketText(details)}</Words>
            {hasDays && (
                <>
                    <Range
                        name="Day"
                        range={rangeOf(
                            today === undefined ? [] : [today],
                            change?.isNextDay ? null : price,
                        )}
                        price={price}
                    />
                    <Range
                        name="Year"
                        range={days.length > 1 ? rangeOf(days, price) : null}
                        price={price}
                    />
                </>
            )}
            {[...spreadFacts(details), ...symbolFacts(details)].map(
                ({ name, value }) => (
                    <Fact key={name} name={name} value={orNone(value)} />
                ),
            )}
            {book !== null && (
                <Held
                    book={book}
                    details={details}
                    nameOf={nameOf}
                    onPosition={onPosition}
                    onOrder={onOrder}
                />
            )}
            {watchlist !== null && (
                <Watch watchlist={watchlist} instrument={about} />
            )}
            {onChart !== undefined && hasDays && (
                <Button label="Show the chart" onPress={() => onChart(about)} />
            )}
        </Sheet>
    )
}

/** Where the price is between the lowest and the highest. */
function Range({
    name,
    range,
    price,
}: {
    name: string
    range: ReturnType<typeof rangeOf>
    price: number | null
}) {
    if (range === null) {
        return null
    }
    const { low, high } = range
    const part =
        price === null || high === low
            ? null
            : Math.min(1, Math.max(0, (price - low) / (high - low)))

    return (
        <View
            accessible
            accessibilityLabel={`${name}: low ${priceText(low)}, high ${priceText(high)}`}
            style={styles.range}
        >
            <Words look="small" style={styles.name}>
                {name}
            </Words>
            <Words look="small" color={C.text}>
                {priceText(low)}
            </Words>
            <View style={styles.bar}>
                {part !== null && (
                    <View style={[styles.dot, { left: `${part * 100}%` }]} />
                )}
            </View>
            <Words look="small" color={C.text}>
                {priceText(high)}
            </Words>
        </View>
    )
}

function Watch({
    watchlist,
    instrument,
}: {
    watchlist: Watchlist
    instrument: Instrument
}) {
    useStore(watchlist, 250)
    const isWatched = watchlist.has(instrument)

    return (
        <Button
            label={
                isWatched ? 'Remove from the watchlist' : 'Add to the watchlist'
            }
            look="plain"
            onPress={() =>
                isWatched
                    ? watchlist.remove(instrument)
                    : watchlist.add(instrument)
            }
        />
    )
}

interface InAccount {
    book: AccountBook
    details: SymbolDetails
    /** What an order does, as "Stop loss". */
    nameOf: ((order: Order) => string) | undefined
    onPosition: ((position: HeldPosition) => void) | undefined
    onOrder: ((order: Order) => void) | undefined
}

/** The position and the open orders in it. */
function Held({ book, details, nameOf, onPosition, onOrder }: InAccount) {
    useStore(book, 250)
    const key = keyOfPosition(details)
    const position = book.positions.get(key)
    const orders = book.working.filter(order => keyOfPosition(order) === key)

    return (
        (position !== undefined || orders.length > 0) && (
            <>
                <Heading>In this account</Heading>
                <Card>
                    {position !== undefined && (
                        <Row
                            title={positionText(position)}
                            right={<Profit amount={book.profitOf(position)} />}
                            onPress={onPosition && (() => onPosition(position))}
                        />
                    )}
                    {orders.map(order => (
                        <Row
                            key={order.id}
                            title={`${capitalized(order.side)} ${sizeOf(order)}`}
                            about={aboutText(order, nameOf?.(order))}
                            rightAbout={statusOf(order)[0]}
                            onPress={onOrder && (() => onOrder(order))}
                        />
                    ))}
                </Card>
            </>
        )
    )
}

const styles = themed(() =>
    StyleSheet.create({
        now: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'baseline',
            gap: 12,
        },
        range: { flexDirection: 'row', alignItems: 'center', gap: 10 },
        name: { width: 34 },
        bar: {
            flex: 1,
            height: 4,
            borderRadius: 2,
            backgroundColor: C.edge,
        },
        dot: {
            position: 'absolute',
            top: -4,
            width: 12,
            height: 12,
            marginLeft: -6,
            borderRadius: 6,
            backgroundColor: C.accent,
        },
    }),
)
