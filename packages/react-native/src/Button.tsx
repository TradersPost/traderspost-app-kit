import { ActivityIndicator, StyleSheet, type ViewStyle } from 'react-native'
import { Press } from './motion'
import { C } from './theme'
import { Words } from './Words'

const colorsOf = () => ({
    main: C.button,
    buy: C.buy,
    sell: C.sell,
    danger: C.sell,
    plain: C.line,
})

export const Button = ({
    label,
    look = 'main',
    isBusy = false,
    isOff = isBusy,
    style,
    onPress,
}: {
    label: string
    look?: keyof ReturnType<typeof colorsOf>
    /** It waits for an answer. */
    isBusy?: boolean
    isOff?: boolean
    style?: ViewStyle
    onPress: () => void
}) => (
    <Press
        accessibilityRole="button"
        accessibilityState={{ disabled: isOff, busy: isBusy }}
        disabled={isOff}
        onPress={onPress}
        style={[
            styles.button,
            { backgroundColor: colorsOf()[look] },
            isOff && styles.dim,
            style,
        ]}
    >
        {isBusy && <ActivityIndicator color="#fff" />}
        <Words look="strong" color={look === 'plain' ? C.text : '#fff'}>
            {label}
        </Words>
    </Press>
)

const styles = StyleSheet.create({
    button: {
        minHeight: 52,
        paddingHorizontal: 18,
        borderRadius: 16,
        flexDirection: 'row',
        gap: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dim: { opacity: 0.6 },
})
