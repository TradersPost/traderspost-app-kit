import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { Arrive } from './motion'
import { C, themed } from './theme'
import { useTop } from './use-top'
import { useBottom } from './use-wide'

/** A screen that scrolls, as wide as is good to read on a tablet or a Mac. */
export function Page({
    isOpen = true,
    children,
}: {
    /** Whether it is the screen that is looked at. With `useIsFocused()` of your router it comes in softly each time. */
    isOpen?: boolean
    children: ReactNode
}) {
    const top = useTop()
    const bottom = useBottom()

    return (
        <ScrollView
            style={styles.page}
            contentInsetAdjustmentBehavior="never"
            contentContainerStyle={[
                styles.scroll,
                { paddingTop: top + 14, paddingBottom: bottom + 16 },
            ]}
        >
            <Arrive isOpen={isOpen}>
                <View style={styles.column}>{children}</View>
            </Arrive>
        </ScrollView>
    )
}

const styles = themed(() =>
    StyleSheet.create({
        page: { flex: 1, backgroundColor: C.page },
        scroll: { paddingHorizontal: 16 },
        column: { width: '100%', maxWidth: 680, alignSelf: 'center', gap: 14 },
    }),
)
