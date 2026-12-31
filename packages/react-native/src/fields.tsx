// The fields of a form.
import { useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import { Choice } from './parts'
import { C, themed } from './theme'
import { Profit, Words } from './Words'

/** A price or a quantity to type. */
export const NumberInput = ({
    label,
    value,
    placeholder = '',
    worth,
    onChange,
}: {
    label: string
    value: string
    placeholder?: string
    /** What it would make or lose. */
    worth?: number | null
    onChange: (value: string) => void
}) => (
    <View style={styles.grow}>
        <Words look="small">{label}</Words>
        <TextInput
            accessibilityLabel={label}
            value={value}
            onChangeText={onChange}
            keyboardType="decimal-pad"
            inputMode="decimal"
            selectTextOnFocus
            placeholder={placeholder}
            placeholderTextColor={C.muted}
            style={styles.input}
        />
        {worth != null && <Profit look="small" amount={worth} />}
    </View>
)

/** Two or three are beside each other, and more open below. */
export function Pick({
    label,
    value,
    options,
    onChange,
}: {
    label: string
    value: string
    options: [value: string, text: string][]
    onChange: (value: string) => void
}) {
    const [isOpen, setOpen] = useState(false)
    if (options.length <= 3 && options.every(([, text]) => text.length < 15)) {
        return (
            <View style={[styles.grow, styles.group]}>
                <Words look="small">{label}</Words>
                <Choice
                    label={label}
                    value={value}
                    options={options}
                    onChoose={onChange}
                />
            </View>
        )
    }
    const chosen = options.find(([one]) => one === value)?.[1] ?? ''

    return (
        <View style={[styles.grow, styles.group]}>
            <Words look="small">{label}</Words>
            <Pressable
                role="button"
                accessibilityLabel={`${label}, ${chosen}`}
                aria-expanded={isOpen}
                onPress={() => setOpen(!isOpen)}
                style={[styles.input, styles.pick]}
            >
                <Words>{chosen}</Words>
                <Words color={C.muted}>{isOpen ? '▴' : '▾'}</Words>
            </Pressable>
            {isOpen &&
                options.map(([one, text]) => (
                    <Pressable
                        key={one}
                        role="radio"
                        accessibilityLabel={text}
                        aria-checked={one === value}
                        style={styles.option}
                        onPress={() => {
                            onChange(one)
                            setOpen(false)
                        }}
                    >
                        <Words color={one === value ? C.accent : C.text}>
                            {text}
                        </Words>
                    </Pressable>
                ))}
        </View>
    )
}

const styles = themed(() =>
    StyleSheet.create({
        grow: { flex: 1 },
        group: { gap: 6 },
        input: {
            marginTop: 6,
            height: 48,
            paddingHorizontal: 14,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: C.line,
            backgroundColor: C.page,
            color: C.text,
            fontSize: 17,
            fontVariant: ['tabular-nums'],
        },
        pick: {
            marginTop: 0,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
        },
        option: {
            minHeight: 44,
            paddingHorizontal: 14,
            justifyContent: 'center',
        },
    }),
)
