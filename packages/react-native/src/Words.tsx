import { profitText, wayOf } from '@traderspost/accounts/text'
import { Text, type TextProps } from 'react-native'
import { C, colorOf } from './theme'

const LOOKS = {
    huge: { fontSize: 40, fontWeight: '700', letterSpacing: -1.2 },
    title: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4 },
    strong: { fontSize: 16, fontWeight: '600' },
    text: { fontSize: 16 },
    small: { fontSize: 13 },
} as const

/** Any text of the app. Its numbers are all as wide, so that prices do not jump. */
export const Words = ({
    look = 'text',
    color,
    style,
    ...rest
}: TextProps & { look?: keyof typeof LOOKS; color?: string }) => (
    <Text
        {...rest}
        maxFontSizeMultiplier={1.4}
        style={[
            {
                color: look === 'small' ? C.muted : C.text,
                fontVariant: ['tabular-nums'],
            },
            LOOKS[look],
            color === undefined ? null : { color },
            style,
        ]}
    />
)

/** What something made or lost, in its color. */
export const Profit = ({
    amount,
    ...rest
}: TextProps & { amount: number | null; look?: keyof typeof LOOKS }) => (
    <Words {...rest} color={colorOf(wayOf(amount), C.muted)}>
        {profitText(amount)}
    </Words>
)
