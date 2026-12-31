// Small parts that several screens share.
import type { Account } from '@traderspost/accounts'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Switch, View } from 'react-native'
import { BrokerLogo } from './BrokerLogo'
import { Slider } from './motion'
import { C, themed } from './theme'
import { Words } from './Words'

/** A line of a list: two texts on the left and two on the right. */
export const Row = ({
    icon,
    title,
    about,
    right,
    rightAbout,
    label,
    onPress,
}: {
    icon?: ReactNode
    title: ReactNode
    about?: ReactNode
    right?: ReactNode
    rightAbout?: ReactNode
    /** For a screen reader. */
    label?: string
    onPress?: () => void
}) => (
    <Pressable
        accessibilityRole={onPress === undefined ? undefined : 'button'}
        accessibilityLabel={label}
        disabled={onPress === undefined}
        onPress={onPress}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
        {icon}
        <View style={styles.main}>
            <Words look="strong" numberOfLines={1}>
                {title}
            </Words>
            {about !== undefined && (
                <Words look="small" numberOfLines={1}>
                    {about}
                </Words>
            )}
        </View>
        <View style={styles.end}>
            {typeof right === 'string' ? (
                <Words look="strong">{right}</Words>
            ) : (
                right
            )}
            {rightAbout !== undefined && (
                <Words look="small">{rightAbout}</Words>
            )}
        </View>
    </Pressable>
)

/** Rows that belong together. */
export const Card = ({ children }: { children: ReactNode }) => (
    <View style={styles.card}>{children}</View>
)

export const Heading = ({ children }: { children: ReactNode }) => (
    <Words look="strong" role="heading" style={styles.heading}>
        {children}
    </Words>
)

/** One of a few. */
export const Choice = <T extends string>({
    label,
    value,
    options,
    onChoose,
}: {
    label: string
    value: T
    options: [value: T, text: string][]
    onChoose: (value: T) => void
}) => (
    <View role="radiogroup" accessibilityLabel={label} style={styles.choice}>
        <View style={styles.options}>
            <Slider
                index={options.findIndex(([one]) => one === value)}
                count={options.length}
                style={styles.chosen}
            />
            {options.map(([one, text]) => (
                <Pressable
                    key={one}
                    role="radio"
                    accessibilityLabel={text}
                    aria-checked={one === value}
                    onPress={() => onChoose(one)}
                    style={styles.option}
                >
                    <Words
                        look="small"
                        color={one === value ? C.text : C.muted}
                        style={styles.optionText}
                    >
                        {text}
                    </Words>
                </Pressable>
            ))}
        </View>
    </View>
)

/** What is there when there is nothing. */
export const Empty = ({ children }: { children: ReactNode }) => (
    <Words color={C.muted} style={styles.empty}>
        {children}
    </Words>
)

/** Which account it is about. */
export const AccountLine = ({
    account,
    children,
}: {
    account: Account
    children?: ReactNode
}) => (
    <View style={styles.fact}>
        <BrokerLogo name={account.broker} size={24} />
        <Words look="small" style={styles.grow}>
            {account.label}
        </Words>
        {children}
    </View>
)

/** A name and its value. What is null is on its way. */
export const Fact = ({
    name,
    value,
    color,
}: {
    name: string
    value: string | null
    color?: string
}) => (
    <View style={styles.fact}>
        <Words color={C.muted}>{name}</Words>
        <Words color={color} style={styles.value}>
            {value ?? '…'}
        </Words>
    </View>
)

/** Something to turn on or off. */
export const Toggle = ({
    label,
    about,
    isOn,
    isOff = false,
    onChange,
}: {
    label: string
    about?: string
    isOn: boolean
    /** Whether it cannot be changed. */
    isOff?: boolean
    onChange: (isOn: boolean) => void
}) => (
    <View style={styles.toggle}>
        <View style={styles.grow}>
            <Words>{label}</Words>
            {about !== undefined && <Words look="small">{about}</Words>}
        </View>
        <Switch
            accessibilityLabel={label}
            value={isOn}
            disabled={isOff}
            onValueChange={onChange}
            trackColor={{ true: C.button, false: C.line }}
            thumbColor="#fff"
        />
    </View>
)

const styles = themed(() =>
    StyleSheet.create({
        row: {
            // A button of a browser is round by itself.
            borderRadius: 0,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            minHeight: 64,
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderColor: C.line,
            marginTop: -StyleSheet.hairlineWidth,
        },
        pressed: { backgroundColor: C.line },
        main: { flex: 1, gap: 2 },
        end: { alignItems: 'flex-end', gap: 2 },
        fact: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
        },
        grow: { flex: 1 },
        value: { flexShrink: 1, textAlign: 'right' },
        toggle: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
            minHeight: 44,
        },
        card: {
            borderRadius: 20,
            overflow: 'hidden',
            backgroundColor: C.raised,
            borderColor: C.line,
            borderWidth: StyleSheet.hairlineWidth,
        },
        heading: { marginTop: 10 },
        choice: {
            padding: 3,
            borderRadius: 14,
            backgroundColor: C.raised,
        },
        option: {
            flex: 1,
            minHeight: 34,
            paddingHorizontal: 2,
            alignItems: 'center',
            justifyContent: 'center',
        },
        options: { flexDirection: 'row' },
        chosen: { backgroundColor: C.line, borderRadius: 11 },
        optionText: { fontWeight: '600' },
        empty: {
            textAlign: 'center',
            paddingVertical: 28,
            paddingHorizontal: 20,
        },
    }),
)
