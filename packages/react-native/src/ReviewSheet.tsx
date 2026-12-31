// The question before anything is sent. It is drawn from plain data, so it is the same for an order, a change, a cancel and a close.
import {
    capitalized,
    positionText,
    profitText,
    sizeOf,
    wayOf,
} from '@traderspost/accounts/text'
import type { Asked, Confirmation } from '@traderspost/orders'
import { reviewOf } from '@traderspost/orders/text'
import { StyleSheet, Switch, View } from 'react-native'
import { BrokerLogo } from './BrokerLogo'
import { Button } from './Button'
import { Sheet } from './Sheet'
import { C, colorOf, themed } from './theme'
import { Words } from './Words'

type One = NonNullable<ReturnType<typeof reviewOf>['head']>

const LOOKS = {
    buy: 'buy',
    sell: 'sell',
    change: 'main',
    danger: 'danger',
} as const

const headOf = (one: One): string =>
    'notional' in one
        ? `${capitalized(one.side)} ${sizeOf(one)} ${one.symbol}`
        : positionText(one)

export function ReviewSheet({
    asked,
    confirmation,
}: {
    asked: Asked
    confirmation: Confirmation
}) {
    const { account, step } = asked
    const { title, head, about, figures, details, list, notes, ...review } =
        reviewOf(asked)
    const isBusy = step === 'checking' || step === 'sending'
    const isOver = step === 'over'

    return (
        <Sheet
            title={title}
            canClose={step !== 'sending'}
            onClose={() => confirmation.close()}
            footer={
                <>
                    {!isOver && account.mode === 'live' && (
                        <Words look="small" color={C.wait}>
                            This is a live account and uses real money.
                        </Words>
                    )}
                    <View style={styles.buttons}>
                        <Button
                            label={isOver ? 'Close' : 'Go back'}
                            look="plain"
                            isOff={step === 'sending'}
                            style={styles.grow}
                            onPress={() => confirmation.close()}
                        />
                        {!isOver && (
                            <Button
                                label={
                                    step === 'checking'
                                        ? 'Checking'
                                        : step === 'sending'
                                          ? 'Sending'
                                          : review.action
                                }
                                look={LOOKS[review.tone]}
                                isBusy={isBusy}
                                style={styles.send}
                                onPress={() => confirmation.send()}
                            />
                        )}
                    </View>
                </>
            }
        >
            <View style={styles.account}>
                <BrokerLogo name={account.broker} size={24} />
                <Words look="small">{account.label}</Words>
            </View>
            {head != null && <Words look="title">{headOf(head)}</Words>}
            {!!about && <Words color={C.muted}>{about}</Words>}
            {figures.length > 0 && (
                <View style={styles.figures}>
                    {figures.map(({ name, value, note, way }) => (
                        <View key={name} style={styles.figure}>
                            <Words look="small">{name}</Words>
                            <Words look="title" color={colorOf(way)}>
                                {value ?? '…'}
                            </Words>
                            {!!note && <Words look="small">{note}</Words>}
                        </View>
                    ))}
                </View>
            )}
            {details.map(({ name, value, before }) => (
                <View key={name} style={styles.detail}>
                    <Words color={C.muted}>{name}</Words>
                    <Words style={styles.value}>
                        {before === undefined ? value : `${before} → ${value}`}
                    </Words>
                </View>
            ))}
            {list.map(({ one, about: does, profit }) => (
                <View key={keyOf(one)} style={styles.detail}>
                    <Words>{headOf(one)}</Words>
                    {profit === undefined ? (
                        <Words color={C.muted}>{does}</Words>
                    ) : (
                        <Words color={colorOf(wayOf(profit), C.muted)}>
                            {profitText(profit)}
                        </Words>
                    )}
                </View>
            ))}
            {review.choice !== null && (
                <View style={styles.detail}>
                    <Words style={styles.grow}>{review.choice.label}</Words>
                    <Switch
                        accessibilityLabel={review.choice.label}
                        value={review.choice.isOn}
                        disabled={step === 'sending'}
                        onValueChange={isOn => confirmation.chooseCancel(isOn)}
                        trackColor={{ true: C.button, false: C.line }}
                        thumbColor="#fff"
                    />
                </View>
            )}
            {notes.map(({ kind, title: said, texts }) => (
                <View
                    key={said}
                    role="alert"
                    style={[
                        styles.note,
                        { borderColor: kind === 'stop' ? C.down : C.wait },
                    ]}
                >
                    <Words look="strong">{said}</Words>
                    {texts.map(text => (
                        <Words key={text} look="small" color={C.text}>
                            {text}
                        </Words>
                    ))}
                </View>
            ))}
        </Sheet>
    )
}

const keyOf = (one: One) => ('notional' in one ? one.id : one.symbol)

const styles = themed(() =>
    StyleSheet.create({
        buttons: { flexDirection: 'row', gap: 10 },
        grow: { flex: 1 },
        send: { flex: 2 },
        account: { flexDirection: 'row', alignItems: 'center', gap: 8 },
        figures: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
        figure: {
            flexGrow: 1,
            flexBasis: '45%',
            padding: 12,
            borderRadius: 12,
            backgroundColor: C.page,
        },
        detail: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
        },
        value: { flexShrink: 1, textAlign: 'right' },
        note: {
            gap: 4,
            padding: 12,
            borderRadius: 10,
            borderLeftWidth: 3,
            backgroundColor: C.page,
        },
    }),
)
