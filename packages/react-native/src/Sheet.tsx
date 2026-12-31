import { type ReactNode, useEffect, useRef } from 'react'
import {
    Animated,
    BackHandler,
    Keyboard,
    KeyboardAvoidingView,
    PanResponder,
    Pressable,
    ScrollView,
    StyleSheet,
    useWindowDimensions,
    View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon } from './Icon'
import { NATIVE, springTo } from './motion'
import { C, themed } from './theme'
import { useWide } from './use-wide'
import { Words } from './Words'

/** Slides up over the app. A second one can be over it, as the question is over the order form. */
export function Sheet({
    title,
    canClose = true,
    isTall = false,
    onClose,
    footer,
    children,
}: {
    title: string
    /** False while something is sent, as the answer has to be waited for. */
    canClose?: boolean
    /** Always as high as it can be, for a list that changes while someone types: it would jump otherwise. */
    isTall?: boolean
    onClose: () => void
    /** Stays in reach while the rest scrolls. */
    footer?: ReactNode
    children: ReactNode
}) {
    const { height } = useWindowDimensions()
    const { bottom, top } = useSafeAreaInsets()
    const shown = useRef(new Animated.Value(0)).current
    useEffect(() => {
        // The keyboard is that of the form below, and would cover this one.
        Keyboard.dismiss()
        springTo(shown, 1)
    }, [shown])
    const isWide = useWide()
    const drag = useRef(new Animated.Value(0)).current
    const close = useRef(() => {})
    close.current = () => {
        if (canClose) {
            Animated.timing(shown, {
                toValue: 0,
                duration: 170,
                useNativeDriver: NATIVE,
            }).start(onClose)
        }
    }
    /** The top of the sheet can be pulled down, and it is gone when that was far or fast enough. */
    const pull = useRef(
        PanResponder.create({
            onMoveShouldSetPanResponder: (_, { dy, dx }) =>
                dy > 6 && dy > Math.abs(dx),
            onPanResponderMove: (_, { dy }) => drag.setValue(Math.max(0, dy)),
            onPanResponderRelease: (_, { dy, vy }) => {
                if (dy > 110 || vy > 0.9) {
                    close.current()
                } else {
                    springTo(drag, 0)
                }
            },
            onPanResponderTerminate: () => springTo(drag, 0),
        }),
    ).current
    useEffect(() => {
        const back = BackHandler.addEventListener('hardwareBackPress', () => {
            close.current()

            return true
        })

        return () => back.remove()
    }, [])

    return (
        <KeyboardAvoidingView
            behavior="padding"
            accessibilityViewIsModal
            style={[
                StyleSheet.absoluteFill,
                styles.host,
                { paddingTop: top + 24 },
                isWide && styles.inMiddle,
            ]}
        >
            <Animated.View
                style={[StyleSheet.absoluteFill, { opacity: shown }]}
            >
                <Pressable
                    accessibilityLabel="Close"
                    style={[StyleSheet.absoluteFill, styles.behind]}
                    onPress={() => close.current()}
                />
            </Animated.View>
            <Animated.View
                style={[
                    styles.sheet,
                    isTall && styles.tall,
                    isWide && styles.dialog,
                    isWide && isTall && styles.tallDialog,
                    isWide && { opacity: shown },
                    {
                        transform: isWide
                            ? [
                                  {
                                      scale: shown.interpolate({
                                          inputRange: [0, 1],
                                          outputRange: [0.95, 1],
                                      }),
                                  },
                              ]
                            : [
                                  { translateY: drag },
                                  {
                                      translateY: shown.interpolate({
                                          inputRange: [0, 1],
                                          outputRange: [height, 0],
                                      }),
                                  },
                              ],
                    },
                ]}
            >
                <View
                    {...(isWide ? null : pull.panHandlers)}
                    style={styles.head}
                >
                    {!isWide && (
                        <View style={styles.top}>
                            <View style={styles.grip} />
                        </View>
                    )}
                    <Words look="title" role="heading" style={styles.title}>
                        {title}
                    </Words>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Close"
                        hitSlop={14}
                        disabled={!canClose}
                        onPress={() => close.current()}
                        style={styles.close}
                    >
                        <Icon name="close" color={C.muted} size={18} />
                    </Pressable>
                </View>
                <ScrollView
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="interactive"
                    contentContainerStyle={[
                        styles.body,
                        footer === undefined && { paddingBottom: bottom + 20 },
                    ]}
                >
                    {children}
                </ScrollView>
                {footer !== undefined && (
                    <View
                        style={[styles.footer, { paddingBottom: bottom + 12 }]}
                    >
                        {footer}
                    </View>
                )}
            </Animated.View>
        </KeyboardAvoidingView>
    )
}

const styles = themed(() =>
    StyleSheet.create({
        host: { justifyContent: 'flex-end', alignItems: 'center' },
        inMiddle: { justifyContent: 'center' },
        dialog: {
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderRadius: 24,
            overflow: 'hidden',
        },
        tall: { flexGrow: 1 },
        tallDialog: { flexGrow: 0, height: 560 },
        top: {
            position: 'absolute',
            top: 8,
            left: 0,
            right: 0,
            alignItems: 'center',
        },
        grip: {
            width: 38,
            height: 5,
            borderRadius: 3,
            backgroundColor: C.edge,
        },
        behind: { backgroundColor: '#05090dc7' },
        sheet: {
            // As high as what is in it, or as the room above the keyboard.
            flexShrink: 1,
            width: '100%',
            maxWidth: 560,
            backgroundColor: C.raised,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderColor: C.line,
            borderWidth: StyleSheet.hairlineWidth,
            borderBottomWidth: 0,
        },
        head: {
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 20,
            paddingTop: 24,
            paddingBottom: 12,
        },
        title: { flex: 1 },
        close: {
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: C.line,
            alignItems: 'center',
            justifyContent: 'center',
        },
        body: { paddingHorizontal: 20, paddingBottom: 16, gap: 14 },
        footer: { paddingHorizontal: 20, paddingTop: 12, gap: 10 },
    }),
)
