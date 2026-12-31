import type { Account, Instrument, SymbolSearch } from '@traderspost/accounts'
import { CLASS_NAMES, words } from '@traderspost/accounts/text'
import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, TextInput } from 'react-native'
import { Card, Empty, Row } from './parts'
import { Sheet } from './Sheet'
import { C, themed } from './theme'

/** The search: to chart something, or to put it on a watchlist. */
export function SymbolSheet({
    search,
    account,
    title,
    onPick,
    onClose,
}: {
    search: SymbolSearch
    /** Only what can be traded in it is found. */
    account: Account
    title: string
    onPick: (instrument: Instrument) => void
    onClose: () => void
}) {
    const [text, setText] = useState('')
    const [rows, setRows] = useState<Instrument[] | null>(null)
    const [hasFailed, setFailed] = useState(false)
    useEffect(() => {
        let isOld = false
        const timer = setTimeout(
            () => {
                search.find(text, account).then(
                    found => {
                        if (!isOld) {
                            setRows(found)
                            setFailed(false)
                        }
                    },
                    () => isOld || setFailed(true),
                )
            },
            text === '' ? 0 : 150,
        )

        return () => {
            isOld = true
            clearTimeout(timer)
        }
    }, [text, search, account])

    return (
        <Sheet title={title} isTall onClose={onClose}>
            <TextInput
                accessibilityLabel="Symbol or name"
                autoFocus
                autoCapitalize="characters"
                autoCorrect={false}
                value={text}
                onChangeText={setText}
                placeholder="Symbol or name"
                placeholderTextColor={C.muted}
                returnKeyType="search"
                onSubmitEditing={() => rows?.[0] && onPick(rows[0])}
                style={styles.search}
            />
            {hasFailed ? (
                <Empty>The search did not answer. Type again to retry.</Empty>
            ) : rows === null ? (
                <ActivityIndicator color={C.accent} />
            ) : rows.length === 0 ? (
                <Empty>Nothing found in this account.</Empty>
            ) : (
                <Card>
                    {rows.map(one => (
                        <Row
                            key={`${one.symbol} ${one.assetClass}`}
                            title={one.symbol}
                            about={one.about}
                            rightAbout={
                                CLASS_NAMES[one.assetClass] ??
                                words(one.assetClass)
                            }
                            onPress={() => onPick(one)}
                        />
                    ))}
                </Card>
            )}
        </Sheet>
    )
}

const styles = themed(() =>
    StyleSheet.create({
        search: {
            height: 50,
            paddingHorizontal: 14,
            borderRadius: 12,
            backgroundColor: C.page,
            color: C.text,
            fontSize: 17,
        },
    }),
)
