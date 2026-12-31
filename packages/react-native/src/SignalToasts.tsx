import type { Signals } from '@traderspost/accounts'
import * as Haptics from 'expo-haptics'
import { useEffect } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { C, themed } from './theme'
import { useStore } from './use-store'
import { useTop } from './use-top'
import { Words } from './Words'

/** What was just sent, what filled and which price was reached, over everything. A tap takes one away. */
export function SignalToasts({
    signals,
    said = '',
}: {
    signals: Signals
    /** Something of your own to say, as what was just sent. */
    said?: string
}) {
    const top = useTop()
    useStore(signals)
    const all = signals.all.slice(0, 3)
    const newest = `${said} ${all[0]?.id}`
    useEffect(() => {
        if (newest !== ' undefined') {
            Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Success,
            ).catch(() => {})
        }
    }, [newest])

    return (
        <View pointerEvents="box-none" style={[styles.all, { top: top + 8 }]}>
            {said !== '' && (
                <View
                    role="status"
                    accessibilityLiveRegion="polite"
                    pointerEvents="none"
                    style={styles.said}
                >
                    <Words look="strong">{said}</Words>
                </View>
            )}
            {all.map(({ id, kind, title, text }) => (
                <Pressable
                    key={id}
                    accessibilityRole="button"
                    accessibilityLabel={`${title}. ${text} Tap to dismiss.`}
                    accessibilityLiveRegion="polite"
                    onPress={() => signals.dismiss(id)}
                    style={[
                        styles.said,
                        kind === 'alert' && { borderColor: C.wait },
                    ]}
                >
                    <Words look="strong">{title}</Words>
                    <Words look="small">{text}</Words>
                </Pressable>
            ))}
        </View>
    )
}

const styles = themed(() =>
    StyleSheet.create({
        all: {
            position: 'absolute',
            alignSelf: 'center',
            width: '100%',
            maxWidth: 520,
            paddingHorizontal: 16,
            gap: 8,
        },
        said: {
            padding: 14,
            borderRadius: 14,
            backgroundColor: C.line,
            borderLeftWidth: 4,
            borderColor: C.up,
            gap: 2,
        },
    }),
)
