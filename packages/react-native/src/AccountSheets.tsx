// Choosing an account, and what is in one.
import type { AccountBook, Portfolio } from '@traderspost/accounts'
import { balanceFacts, wayOf } from '@traderspost/accounts/text'
import { StyleSheet, View } from 'react-native'
import { BrokerLogo } from './BrokerLogo'
import { Button } from './Button'
import { AccountLine, Card, Empty, Fact, Heading, Row } from './parts'
import { Sheet } from './Sheet'
import { colorOf } from './theme'
import { useStore } from './use-store'

export function AccountSheet({
    portfolio,
    chosen,
    onChoose,
    onClose,
}: {
    portfolio: Portfolio
    chosen: AccountBook | null
    onChoose: (book: AccountBook) => void
    onClose: () => void
}) {
    return (
        <Sheet title="Choose an account" onClose={onClose}>
            {(['paper', 'live'] as const).map(mode => {
                const books = portfolio.of(mode)

                return (
                    books.length > 0 && (
                        <View key={mode} style={styles.group}>
                            <Heading>
                                {mode === 'paper' ? 'Paper' : 'Live'}
                            </Heading>
                            <Card>
                                {books.map(book => (
                                    <Row
                                        key={book.account.key}
                                        icon={
                                            <BrokerLogo
                                                name={book.account.broker}
                                            />
                                        }
                                        title={book.account.label}
                                        about={book.account.broker}
                                        right={book === chosen ? '✓' : ''}
                                        onPress={() => onChoose(book)}
                                    />
                                ))}
                            </Card>
                        </View>
                    )
                )
            })}
        </Sheet>
    )
}

/** The balances of an account as its prices move, and what can be done with all that is in it. */
export function BalanceSheet({
    book,
    onChart,
    onCancelAll,
    onCloseAll,
    onClose,
}: {
    book: AccountBook
    /** Charts something in this account. */
    onChart?: () => void
    onCancelAll?: () => void
    onCloseAll?: () => void
    onClose: () => void
}) {
    useStore(book, 250)
    const { account, balance, positions, working } = book
    const { now, state } = balance
    const canTrade = account.canTrade && account.enabled

    return (
        <Sheet title={account.broker} onClose={onClose}>
            <AccountLine account={account} />
            {now !== null ? (
                balanceFacts(now).map(({ name, value, profit }) => (
                    <Fact
                        key={name}
                        name={name}
                        value={value ?? '–'}
                        color={colorOf(wayOf(profit))}
                    />
                ))
            ) : (
                <Empty>
                    {state === 'unreported'
                        ? 'This broker does not report balances.'
                        : state === 'failed'
                          ? 'The balances could not be read.'
                          : 'Reading the balances'}
                </Empty>
            )}
            {state === 'failed' && (
                <Button
                    label="Read them again"
                    look="plain"
                    onPress={() => balance.load()}
                />
            )}
            {onChart !== undefined && (
                <Button
                    label="Show it on the chart"
                    look="plain"
                    onPress={onChart}
                />
            )}
            {onCancelAll !== undefined && canTrade && working.length > 0 && (
                <Button
                    label="Cancel all orders"
                    look="danger"
                    onPress={onCancelAll}
                />
            )}
            {onCloseAll !== undefined && canTrade && positions.size > 0 && (
                <Button
                    label="Close all positions"
                    look="danger"
                    onPress={onCloseAll}
                />
            )}
        </Sheet>
    )
}

const styles = StyleSheet.create({ group: { gap: 8 } })
