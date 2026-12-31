// How things move: always the same spring, and none for people who asked their device for less motion.
import { type ReactNode, useEffect, useRef, useState } from 'react'
import {
    AccessibilityInfo,
    Animated,
    Platform,
    Pressable,
    type PressableProps,
    type StyleProp,
    StyleSheet,
    View,
    type ViewStyle,
} from 'react-native'
import { C } from './theme'

/** A browser has no driver of its own for this. */
export const NATIVE = Platform.OS !== 'web'

let isCalm = false
AccessibilityInfo.isReduceMotionEnabled().then(
    is => {
        isCalm = is
    },
    () => {},
)
AccessibilityInfo.addEventListener('reduceMotionChanged', is => {
    isCalm = is
})

export function springTo(
    value: Animated.Value,
    toValue: number,
    done?: () => void,
): void {
    if (isCalm) {
        value.setValue(toValue)
        done?.()
    } else {
        Animated.spring(value, {
            toValue,
            stiffness: 320,
            damping: 32,
            mass: 1,
            useNativeDriver: NATIVE,
        }).start(({ finished }) => finished && done?.())
    }
}

/** A button of any look. It gives way a little under the finger. */
export function Press({
    style,
    children,
    ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
    style?: StyleProp<ViewStyle>
    children: ReactNode
}) {
    const scale = useRef(new Animated.Value(1)).current

    return (
        <Pressable
            {...rest}
            onPressIn={() => springTo(scale, 0.96)}
            onPressOut={() => springTo(scale, 1)}
            style={StyleSheet.flatten(style)?.flex ? styles.grow : undefined}
        >
            <Animated.View style={[style, { transform: [{ scale }] }]}>
                {children}
            </Animated.View>
        </Pressable>
    )
}

/** What is behind the chosen one of several in a line. It slides to the next. */
export function Slider({
    index,
    count,
    isDown = false,
    style,
}: {
    index: number
    count: number
    /** The several are below each other. */
    isDown?: boolean
    style: StyleProp<ViewStyle>
}) {
    const [length, setLength] = useState(0)
    const at = useRef(new Animated.Value(0)).current
    const isPlaced = useRef(false)
    const to = (length / count) * Math.max(0, index)
    useEffect(() => {
        // It is at its place from the start, and moves only later.
        if (isPlaced.current) {
            springTo(at, to)
        } else {
            at.setValue(to)
            isPlaced.current = length > 0
        }
    }, [at, to, length])
    const part = `${100 / count}%` as const

    return (
        <View
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
            onLayout={({ nativeEvent: { layout } }) =>
                setLength(isDown ? layout.height : layout.width)
            }
        >
            {index >= 0 && (
                <Animated.View
                    style={[
                        isDown
                            ? { height: part, width: '100%' }
                            : { width: part, height: '100%' },
                        {
                            transform: [
                                isDown
                                    ? { translateY: at }
                                    : { translateX: at },
                            ],
                        },
                    ]}
                >
                    <View style={[styles.grow, style]} />
                </Animated.View>
            )}
        </View>
    )
}

/** A screen comes in softly each time it is opened. */
export function Arrive({
    isOpen = true,
    children,
}: {
    /** Whether it is the one that is looked at, as `useIsFocused()` of a router says. */
    isOpen?: boolean
    children: ReactNode
}) {
    const shown = useRef(new Animated.Value(0)).current
    useEffect(() => {
        if (isOpen) {
            springTo(shown, 1)
        } else {
            shown.setValue(0)
        }
    }, [isOpen, shown])

    return (
        <Animated.View
            style={[
                styles.grow,
                {
                    opacity: shown,
                    transform: [
                        {
                            translateY: shown.interpolate({
                                inputRange: [0, 1],
                                outputRange: [14, 0],
                            }),
                        },
                    ],
                },
            ]}
        >
            {children}
        </Animated.View>
    )
}

/** Lights up in the color of the way a price went. */
export function Flash({
    value,
    children,
}: {
    value: number | null
    children: ReactNode
}) {
    const before = useRef(value)
    const light = useRef(new Animated.Value(0)).current
    const color = useRef('transparent')
    if (value !== null && before.current !== null && value !== before.current) {
        color.current = value > before.current ? C.up : C.down
    }
    useEffect(() => {
        const isOther = before.current !== null && before.current !== value
        before.current = value
        if (isOther && !isCalm) {
            light.setValue(0.16)
            Animated.timing(light, {
                toValue: 0,
                duration: 700,
                useNativeDriver: NATIVE,
            }).start()
        }
    }, [value, light])

    return (
        <View>
            <Animated.View
                pointerEvents="none"
                style={[
                    styles.flash,
                    { backgroundColor: color.current, opacity: light },
                ]}
            />
            {children}
        </View>
    )
}

/** Holds the place of a number that is on its way, so that nothing jumps when it comes. */
export function Waiting({ width, height }: { width: number; height: number }) {
    const light = useRef(new Animated.Value(1)).current
    useEffect(() => {
        const pulse = Animated.loop(
            Animated.sequence(
                [0.45, 1].map(toValue =>
                    Animated.timing(light, {
                        toValue,
                        duration: 700,
                        useNativeDriver: NATIVE,
                    }),
                ),
            ),
        )
        if (!isCalm) {
            pulse.start()
        }

        return () => pulse.stop()
    }, [light])

    return (
        <Animated.View
            accessibilityLabel="Loading"
            style={{
                width,
                height,
                borderRadius: height / 3,
                backgroundColor: C.line,
                opacity: light,
            }}
        />
    )
}

const styles = StyleSheet.create({
    grow: { flex: 1 },
    flash: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: -6,
        right: -6,
        borderRadius: 8,
    },
})
