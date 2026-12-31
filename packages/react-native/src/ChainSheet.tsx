import type {
    Instrument,
    OptionChain,
    Store,
    StrikeRow,
} from '@traderspost/accounts'
import {
    awayText,
    chainText,
    contractText,
    expirationText,
    priceText,
    strikeText,
} from '@traderspost/accounts/text'
import type { OptionStrike, OptionType, OrderSide } from '@traderspost/sdk'
import { Fragment, useEffect } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Button } from './Button'
import { AccountLine, Empty } from './parts'
import { Sheet } from './Sheet'
import { C, themed } from './theme'
import { useStore } from './use-store'
import { Words } from './Words'

/** A contract, at the price that was tapped or empty when there is none. */
type Pick = (contract: Instrument, side: OrderSide, price: string) => void

/** The option chain: choose an expiration, then a price to buy or sell a contract at. */
export function ChainSheet({
    chain,
    quote,
    onPick,
    onClose,
}: {
    chain: OptionChain
    /** The price of the stock. */
    quote: Store & { price: number | null }
    onPick: Pick
    onClose: () => void
}) {
    useStore(chain)
    useStore(quote, 250)
    useEffect(() => chain.open(), [chain])
    const { ticker, account, dates, rows, hasMore, isLoading } = chain
    const { price } = quote

    return (
        <Sheet title={`${ticker.symbol} options`} onClose={onClose}>
            <AccountLine account={account}>
                {price !== null && (
                    <Words look="strong">{priceText(price)}</Words>
                )}
            </AccountLine>
            {dates.length > 0 && (
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    role="radiogroup"
                    accessibilityLabel="Expiration"
                    contentContainerStyle={styles.dates}
                >
                    {dates.map(({ expirationDate, daysToExpiration }) => {
                        const isChosen = expirationDate === chain.date

                        return (
                            <Pressable
                                key={expirationDate}
                                role="radio"
                                aria-checked={isChosen}
                                onPress={() => chain.choose(expirationDate)}
                                style={[styles.date, isChosen && styles.chosen]}
                            >
                                <Words look="strong">
                                    {expirationText(
                                        expirationDate,
                                        daysToExpiration,
                                    )}
                                </Words>
                                <Words look="small">
                                    {awayText(daysToExpiration)}
                                </Words>
                            </Pressable>
                        )
                    })}
                </ScrollView>
            )}
            {rows.length === 0 ? (
                <Empty>{chainText(chain)}</Empty>
            ) : (
                <Strikes onPick={onPick} chain={chain} price={price} />
            )}
            {(hasMore || (isLoading && rows.length > 0)) && (
                <Button
                    label="More strikes"
                    look="plain"
                    isOff={isLoading}
                    onPress={() => chain.showMore()}
                />
            )}
            <Words look="small">
                Tap an ask to buy or a bid to sell. You review the order before
                it is sent. Shaded contracts are in the money.
            </Words>
        </Sheet>
    )
}

function Strikes({
    onPick,
    chain,
    price,
}: {
    onPick: Pick
    chain: OptionChain
    price: number | null
}) {
    const { rows, state, ticker, prices } = chain
    useStore(prices, 250)
    // The price of the stock is a row between the strikes.
    const found =
        price === null ? null : rows.findIndex(({ strike }) => strike >= price)
    const above = found === -1 ? rows.length : found
    const now = price !== null && (
        <View style={styles.now}>
            <Words look="small" color="#fff">
                {ticker.symbol} {priceText(price)}
            </Words>
        </View>
    )

    return (
        <View
            pointerEvents={state === 'busy' ? 'none' : 'auto'}
            style={state === 'busy' && styles.waits}
        >
            <View style={styles.row}>
                {['Bid', 'Call ask', 'Strike', 'Put bid', 'Ask'].map(name => (
                    <Words key={name} look="small" style={styles.name}>
                        {name}
                    </Words>
                ))}
            </View>
            {rows.map((row, index) => (
                <Fragment key={strikeText(row)}>
                    {index === above && now}
                    <Strike
                        onPick={onPick}
                        chain={chain}
                        row={row}
                        price={price}
                    />
                </Fragment>
            ))}
            {above === rows.length && now}
        </View>
    )
}

function Strike({
    onPick,
    chain,
    row,
    price,
}: {
    onPick: Pick
    chain: OptionChain
    row: StrikeRow
    price: number | null
}) {
    const { strike, call, put } = row
    const inMoney =
        price === null || strike === price
            ? undefined
            : strike < price
              ? 'call'
              : 'put'
    const cells = (contract: OptionStrike | undefined, type: OptionType) =>
        (['bid', 'ask'] as const).map(kind => (
            <Contract
                key={kind}
                onPick={onPick}
                chain={chain}
                contract={contract}
                type={type}
                kind={kind}
                isInMoney={type === inMoney}
            />
        ))

    return (
        <View style={styles.row}>
            {cells(call, 'call')}
            <Words look="small" color={C.text} style={styles.strike}>
                {strikeText(row)}
            </Words>
            {cells(put, 'put')}
        </View>
    )
}

/** The bid sells the contract and the ask buys it. */
function Contract({
    onPick,
    chain,
    contract,
    type,
    kind,
    isInMoney,
}: {
    onPick: Pick
    chain: OptionChain
    contract: OptionStrike | undefined
    type: OptionType
    kind: 'bid' | 'ask'
    isInMoney: boolean
}) {
    const symbol = contract?.symbol
    if (contract === undefined || symbol == null) {
        return <View style={styles.cell} />
    }
    const price = chain.prices.of(contract, kind)
    const side = kind === 'ask' ? 'buy' : 'sell'
    const about = contractText(chain, contract, type)
    const text = price === null ? '–' : priceText(price)

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${side === 'buy' ? 'Buy' : 'Sell'} ${about}, ${text}`}
            onPress={() =>
                onPick(
                    {
                        symbol,
                        assetClass:
                            chain.ticker.assetClass === 'index'
                                ? 'index_options'
                                : 'option',
                        about,
                    },
                    side,
                    price ?? '',
                )
            }
            style={({ pressed }) => [
                styles.cell,
                isInMoney && styles.inMoney,
                pressed && styles.pressed,
            ]}
        >
            <Words
                look="small"
                color={
                    price === null ? C.muted : kind === 'ask' ? C.up : C.down
                }
            >
                {text}
            </Words>
        </Pressable>
    )
}

const styles = themed(() =>
    StyleSheet.create({
        dates: { gap: 8 },
        date: {
            paddingHorizontal: 14,
            paddingVertical: 8,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: C.line,
            alignItems: 'center',
        },
        chosen: { borderColor: C.accent, backgroundColor: C.inMoney },
        waits: { opacity: 0.5 },
        row: {
            flexDirection: 'row',
            alignItems: 'center',
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderColor: C.line,
        },
        name: { flex: 1, textAlign: 'center', paddingVertical: 6 },
        strike: { flex: 1, textAlign: 'center', fontWeight: '700' },
        cell: {
            flex: 1,
            minHeight: 44,
            alignItems: 'center',
            justifyContent: 'center',
        },
        inMoney: { backgroundColor: C.inMoney },
        pressed: { backgroundColor: C.line },
        now: {
            alignSelf: 'center',
            marginVertical: 4,
            paddingHorizontal: 12,
            paddingVertical: 3,
            borderRadius: 10,
            backgroundColor: C.button,
        },
    }),
)
