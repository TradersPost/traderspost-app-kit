// The top of the portfolio: what all is worth, how the day goes, and which account has how much of it.
import type { AccountBook, Total } from '@traderspost/accounts'
import {
    amountIn,
    profitIn,
    signedPercent,
    wayOf,
} from '@traderspost/accounts/text'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg'
import { Waiting } from './motion'
import { C, colorOf, themed } from './theme'
import { Words } from './Words'

/** An account keeps its color, here and in the list below. */
const SHARES = ['#3b8fe0', '#2bb8a0', '#e0a02b', '#a877e8', '#e8748b']
export const shareColor = (index: number): string => SHARES[index] ?? C.edge

export const Hero = ({
    totals,
    books,
    isReading,
    children,
}: {
    totals: Total[]
    books: AccountBook[]
    isReading: boolean
    children?: ReactNode
}) => (
    <View style={styles.hero}>
        <Glow />
        {children}
        {totals.length === 0 &&
            (isReading ? (
                <>
                    <Waiting width={210} height={42} />
                    <Waiting width={150} height={24} />
                </>
            ) : (
                <Words look="huge" color={C.muted}>
                    Not known
                </Words>
            ))}
        {totals.map(({ currency, value, day, dayPercent, open }) => (
            <View key={currency} style={styles.total}>
                <Words look="huge" adjustsFontSizeToFit numberOfLines={1}>
                    {amountIn(value, currency)}
                </Words>
                <View style={styles.pills}>
                    <Pill
                        name="Today"
                        amount={day}
                        text={`${profitIn(day, currency)} ${signedPercent(dayPercent)}`}
                    />
                    <Pill
                        name="Open"
                        amount={open}
                        text={profitIn(open, currency)}
                    />
                </View>
            </View>
        ))}
        {totals.length === 1 && books.length > 1 && <Shares books={books} />}
    </View>
)

const Pill = ({
    name,
    amount,
    text,
}: {
    name: string
    amount: number | null
    text: string
}) => (
    <View style={styles.pill}>
        <Words look="small">{name}</Words>
        <Words look="small" color={colorOf(wayOf(amount), C.text)}>
            {text}
        </Words>
    </View>
)

/** How the sum divides over the accounts. */
function Shares({ books }: { books: AccountBook[] }) {
    const worths = books.map(({ balance }) =>
        Math.max(0, balance.now?.value ?? 0),
    )

    return (
        worths.some(worth => worth > 0) && (
            <View accessible={false} style={styles.shares}>
                {worths.map(
                    (worth, index) =>
                        worth > 0 && (
                            <View
                                key={books[index]?.account.key}
                                style={{
                                    flex: worth,
                                    minWidth: 4,
                                    backgroundColor: shareColor(index),
                                }}
                            />
                        ),
                )}
            </View>
        )
    )
}

/** Light from the corner, as deep as the theme takes it. */
const Glow = () => (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
            <Defs>
                <RadialGradient id="glow" cx="85%" cy="0%" r="90%">
                    <Stop offset="0" stopColor={C.accent} stopOpacity="0.28" />
                    <Stop offset="1" stopColor={C.accent} stopOpacity="0" />
                </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#glow)" />
        </Svg>
    </View>
)

const styles = themed(() =>
    StyleSheet.create({
        hero: {
            padding: 18,
            gap: 16,
            borderRadius: 24,
            overflow: 'hidden',
            backgroundColor: C.raised,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: C.line,
        },
        total: { gap: 10 },
        pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
        pill: {
            flexDirection: 'row',
            gap: 6,
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 14,
            backgroundColor: C.page,
        },
        shares: {
            flexDirection: 'row',
            gap: 2,
            height: 8,
            borderRadius: 4,
            overflow: 'hidden',
        },
    }),
)
