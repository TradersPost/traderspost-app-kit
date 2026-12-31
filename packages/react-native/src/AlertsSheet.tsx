import type { Instrument, PriceAlerts } from '@traderspost/accounts'
import { alertText, priceText } from '@traderspost/accounts/text'
import type { Quote } from '@traderspost/chart/prices'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Button } from './Button'
import { NumberInput } from './fields'
import { Heading } from './parts'
import { Sheet } from './Sheet'
import { C } from './theme'
import { useStore } from './use-store'
import { Words } from './Words'

/** Sets a price alert for a symbol, and lists all that wait. */
export function AlertsSheet({
    alerts,
    instrument,
    quote,
    onClose,
}: {
    alerts: PriceAlerts
    instrument: Instrument
    /** Its price now. */
    quote: Quote
    onClose: () => void
}) {
    useStore(alerts)
    useStore(quote, 250)
    const [typed, setTyped] = useState('')
    const wanted = Number(typed.replace(',', '.'))
    const { price } = quote
    const why =
        price === null
            ? `The price of ${instrument.symbol} is not known now.`
            : typed === ''
              ? ''
              : !(wanted > 0)
                ? 'Type a price.'
                : wanted === price
                  ? 'It is at that price now.'
                  : ''

    return (
        <Sheet title={`Price alert: ${instrument.symbol}`} onClose={onClose}>
            <NumberInput
                label={
                    price === null
                        ? 'Tell me when it trades at'
                        : `Tell me when it trades at (now ${priceText(price)})`
                }
                value={typed}
                onChange={setTyped}
            />
            <Button
                label="Set alert"
                isOff={why !== '' || typed === ''}
                onPress={() => {
                    if (price !== null) {
                        alerts.add(instrument, wanted, price)
                    }
                    setTyped('')
                }}
            />
            <Words look="small">
                {why ||
                    'It works while this app is open in front, and sends no order.'}
            </Words>
            {alerts.all.length > 0 && <Heading>Waiting</Heading>}
            {alerts.all.map(alert => (
                <View key={alert.id} style={styles.alert}>
                    <Words style={styles.grow}>{alertText(alert)}</Words>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remove the alert: ${alertText(alert)}`}
                        hitSlop={14}
                        onPress={() => alerts.remove(alert.id)}
                    >
                        <Words color={C.muted}>✕</Words>
                    </Pressable>
                </View>
            ))}
        </Sheet>
    )
}

const styles = StyleSheet.create({
    alert: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 40,
    },
    grow: { flex: 1 },
})
