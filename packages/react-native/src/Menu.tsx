// The menu: a bar that floats over the screens of a phone, and a column beside them on a Mac or a tablet.
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect'
import * as Haptics from 'expo-haptics'
import type { ReactNode } from 'react'
import {
    Platform,
    Pressable,
    type PressableProps,
    StyleSheet,
    useWindowDimensions,
    View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon, type IconName } from './Icon'
import { Slider } from './motion'
import { C, theme, themed } from './theme'
import { BAR, useWide } from './use-wide'
import { Words } from './Words'

/** Holds a `MenuItem` for each screen. It is the same with any router, which says what is open. */
export function MenuFrame({
    open,
    count,
    brand,
    onSettings,
    children,
}: {
    /** Which item is open, counted from 0. */
    open: number
    /** How many items there are. */
    count: number
    /** Your logo and name, above the column. There is room for the name when `isRoomy`. */
    brand?: (isRoomy: boolean) => ReactNode
    /** With it the column has the settings at its foot. */
    onSettings?: () => void
    children?: ReactNode
}) {
    const isWide = useWide()
    const isRoomy = useWindowDimensions().width >= ROOMY
    const { top, bottom } = useSafeAreaInsets()
    if (!isWide) {
        return (
            <View
                pointerEvents="box-none"
                style={[styles.floor, { bottom: Math.max(bottom - 8, 12) }]}
            >
                <Glass>
                    <View role="tablist" style={styles.items}>
                        <Slider
                            index={open}
                            count={count}
                            style={styles.light}
                        />
                        {children}
                    </View>
                </Glass>
            </View>
        )
    }

    return (
        <View
            style={[
                styles.side,
                { width: isRoomy ? 208 : 84, paddingTop: top + 18 },
            ]}
        >
            <View style={[styles.brand, !isRoomy && styles.middle]}>
                {brand?.(isRoomy)}
            </View>
            <View>
                <Slider
                    index={open}
                    count={count}
                    isDown
                    style={styles.light}
                />
                <View role="tablist">{children}</View>
            </View>
            <View style={styles.grow} />
            {onSettings !== undefined && (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Settings"
                    style={({ pressed }) => [
                        styles.item,
                        isRoomy ? styles.wideItem : styles.sideItem,
                        pressed && styles.dim,
                    ]}
                    onPress={onSettings}
                >
                    <Icon name="settings" color={C.muted} size={22} />
                    <Words
                        look={isRoomy ? 'text' : 'small'}
                        color={C.muted}
                        style={!isRoomy && styles.tiny}
                    >
                        Settings
                    </Words>
                </Pressable>
            )}
        </View>
    )
}

/** The glass of a new iPhone, and a plain bar with a shadow elsewhere. */
const Glass = ({ children }: { children: ReactNode }) =>
    Platform.OS === 'ios' && isLiquidGlassAvailable() ? (
        <GlassView
            glassEffectStyle="regular"
            colorScheme={theme.isLight ? 'light' : 'dark'}
            style={styles.bar}
        >
            {children}
        </GlassView>
    ) : (
        <View style={[styles.bar, styles.plain]}>{children}</View>
    )

/** One screen in the menu. What a router adds to a link, as its `onPress`, goes in here. */
export function MenuItem({
    isOpen,
    label,
    icon,
    onPress,
    onLongPress,
    onPressIn,
    onPressOut,
}: Pick<
    PressableProps,
    'onPress' | 'onLongPress' | 'onPressIn' | 'onPressOut'
> & { isOpen: boolean; label: string; icon: IconName }) {
    const isWide = useWide()
    const isRoomy = useWindowDimensions().width >= ROOMY
    const color = isOpen ? C.accent : C.muted

    return (
        <Pressable
            onLongPress={onLongPress}
            onPressIn={onPressIn}
            onPressOut={onPressOut}
            role="tab"
            aria-selected={isOpen}
            accessibilityLabel={label}
            onPress={event => {
                if (!isOpen) {
                    Haptics.selectionAsync().catch(() => {})
                }
                onPress?.(event)
            }}
            style={({ pressed }) => [
                styles.item,
                isWide
                    ? isRoomy
                        ? styles.wideItem
                        : styles.sideItem
                    : styles.barItem,
                pressed && styles.dim,
            ]}
        >
            <Icon name={icon} color={color} size={22} isBold={isOpen} />
            <Words
                look={isWide && isRoomy ? 'text' : 'small'}
                color={isOpen ? C.text : C.muted}
                numberOfLines={1}
                style={[
                    isOpen && styles.open,
                    !(isWide && isRoomy) && styles.tiny,
                ]}
            >
                {label}
            </Words>
        </Pressable>
    )
}

/** From here the column has its words beside the icons. */
const ROOMY = 1240

const styles = themed(() =>
    StyleSheet.create({
        floor: {
            position: 'absolute',
            left: 0,
            right: 0,
            alignItems: 'center',
            paddingHorizontal: 18,
        },
        bar: {
            width: '100%',
            maxWidth: 440,
            height: BAR,
            padding: 5,
            borderRadius: BAR / 2,
        },
        plain: {
            backgroundColor: C.raised,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: C.edge,
            boxShadow: '0 10px 30px #00000059',
        },
        light: {
            borderRadius: BAR / 2,
            backgroundColor: C.glow,
        },
        items: { flex: 1, flexDirection: 'row' },
        side: {
            paddingHorizontal: 12,
            paddingBottom: 18,
            borderRightWidth: StyleSheet.hairlineWidth,
            borderColor: C.line,
            backgroundColor: C.page,
        },
        brand: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            paddingHorizontal: 8,
            paddingBottom: 24,
        },
        middle: { justifyContent: 'center' },
        grow: { flex: 1 },
        item: { alignItems: 'center' },
        barItem: { flex: 1, justifyContent: 'center', gap: 2 },
        sideItem: { height: 64, justifyContent: 'center', gap: 4 },
        wideItem: {
            height: 48,
            flexDirection: 'row',
            gap: 14,
            paddingHorizontal: 16,
        },
        open: { fontWeight: '600' },
        tiny: { fontSize: 11 },
        dim: { opacity: 0.55 },
    }),
)
