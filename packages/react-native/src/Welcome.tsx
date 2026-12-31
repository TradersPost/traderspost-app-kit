import { type ReactNode, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BrokerLogo } from './BrokerLogo'
import { Button } from './Button'
import { Toggle } from './parts'
import { C, themed } from './theme'
import { Words } from './Words'

/** The most used come first, much as on https://traderspost.io/connections. */
const BROKERS = [
    ['TradeStation', 'Tradovate', 'Alpaca'],
    ['Interactive Brokers', 'NinjaTrader', 'tastytrade', 'Webull'],
    ['Coinbase', 'E*TRADE', 'Kraken'],
]

/** The first screen: well-known brokers, your words, and the way to sign in. */
export function Welcome({
    logo,
    title,
    lead,
    help,
    reason = '',
    asksForLive = false,
    onSignIn,
}: {
    logo?: ReactNode
    title: string
    lead: string
    /** The small print below the button. */
    help?: string
    /** Why somebody is here again, as after a sign-in that did not finish. */
    reason?: string
    /** Whether the person can choose to trade with real money too. It is off until they turn it on. */
    asksForLive?: boolean
    /** Gives what went wrong, or empty. */
    onSignIn: (hasLive: boolean) => Promise<string>
}) {
    const { top, bottom } = useSafeAreaInsets()
    const [isLeaving, setLeaving] = useState(false)
    const [failed, setFailed] = useState<string | null>(null)
    const [hasLive, setLive] = useState(false)
    const why = failed ?? reason
    const go = async () => {
        setLeaving(true)
        setFailed('')
        setFailed(await onSignIn(hasLive))
        setLeaving(false)
    }

    return (
        <View
            style={[
                styles.page,
                { paddingTop: top + 24, paddingBottom: bottom + 24 },
            ]}
        >
            <View style={styles.brokers}>
                {BROKERS.map((row, at) => (
                    <View key={row[0]} style={styles.row}>
                        {row.map(name => (
                            <BrokerLogo
                                key={name}
                                name={name}
                                size={at === 1 ? 72 : 60}
                            />
                        ))}
                    </View>
                ))}
            </View>
            <View style={styles.words}>
                {logo}
                <Words role="heading" style={styles.title}>
                    {title}
                </Words>
                <Words color={C.muted}>{lead}</Words>
                {why !== '' && (
                    <Words color={C.wait} role="alert">
                        {why}
                    </Words>
                )}
                {asksForLive && (
                    <Toggle
                        label="Also allow trading with real money"
                        isOn={hasLive}
                        onChange={setLive}
                    />
                )}
                <Button
                    label={
                        isLeaving
                            ? 'Opening TradersPost'
                            : 'Sign in to TradersPost'
                    }
                    isBusy={isLeaving}
                    onPress={go}
                />
                {help !== undefined && <Words look="small">{help}</Words>}
            </View>
        </View>
    )
}

const styles = themed(() =>
    StyleSheet.create({
        page: {
            flex: 1,
            paddingHorizontal: 24,
            justifyContent: 'space-between',
            backgroundColor: C.page,
        },
        brokers: { flex: 1, justifyContent: 'center', gap: 18 },
        row: { flexDirection: 'row', justifyContent: 'center', gap: 18 },
        words: { gap: 14, width: '100%', maxWidth: 480, alignSelf: 'center' },
        title: {
            fontSize: 36,
            lineHeight: 40,
            fontWeight: '700',
            letterSpacing: -1,
        },
    }),
)
