import type { HeldPosition } from '@traderspost/accounts'
import { profitText, wayOf } from '@traderspost/accounts/text'
import type { Asked, Confirmation } from '@traderspost/orders'
import { type Note, type Review, reviewOf } from '@traderspost/orders/text'
import type { Order } from '@traderspost/sdk'
import { Alert, AlertDescription, AlertTitle } from '@traderspost/ui/alert'
import { DialogTitle } from '@traderspost/ui/dialog'
import { Spinner } from '@traderspost/ui/spinner'
import { useEffect, useRef } from 'react'
import { AccountLine } from './AccountLine.tsx'
import { Button } from './Button.tsx'
import { Dialog } from './Dialog.tsx'
import { Details, Figures } from './Facts.tsx'
import { Check } from './Field.tsx'
import { ACTIONS, HINT, SUBJECT, TITLE } from './looks.ts'
import { OrderHead } from './OrderHead.tsx'
import { Pending } from './Pending.tsx'
import { useStore } from './use-store.ts'

/** What an order, a change or a close would do, and the button that sends it. It is there for as long as something is asked. */
export function ReviewDialog({ confirmation }: { confirmation: Confirmation }) {
    useStore(confirmation)
    const { asked } = confirmation

    return (
        asked !== null && (
            <Question
                asked={asked}
                onChoose={isOn => confirmation.chooseCancel(isOn)}
                onSend={() => confirmation.send()}
                onClose={() => confirmation.close()}
            />
        )
    )
}

/** What the button to send is like, by what it does. */
const LOOKS = {
    buy: 'buy',
    sell: 'sell',
    danger: 'danger',
    change: 'main',
} as const

function Question({
    asked,
    onChoose,
    onSend,
    onClose,
}: {
    asked: Asked
    onChoose: (isOn: boolean) => void
    onSend: () => void
    onClose: () => void
}) {
    const back = useRef<HTMLButtonElement>(null)
    const { account, step, found } = asked
    const review = reviewOf(asked)
    const isSending = step === 'sending'
    const isChecking = step === 'checking'
    const isBusy = isChecking || isSending
    const canSend = step === 'ready' || isBusy
    useEffect(() => {
        if (step === 'over') {
            back.current?.focus()
        }
    }, [step])

    return (
        <Dialog
            data-tone={
                (found === null && !isChecking) || found?.blocked.length
                    ? ''
                    : review.tone
            }
            className="tp:border-t-3 tp:data-[tone=buy]:border-t-up tp:data-[tone=change]:border-t-link tp:data-[tone=danger]:border-t-down tp:data-[tone=sell]:border-t-down"
            canClose={!isSending}
            onClose={onClose}
        >
            <DialogTitle className={TITLE}>{review.title}</DialogTitle>
            <AccountLine account={account} />
            {isChecking && (
                <p className={HINT} role="status" data-busy>
                    Checking with the broker
                </p>
            )}
            <Found review={review} />
            {review.choice !== null && (
                <Check
                    label={review.choice.label}
                    className="tp:mt-3.5 tp:font-semibold tp:text-foreground"
                    checked={review.choice.isOn}
                    disabled={isSending}
                    onChange={({ target }) => onChoose(target.checked)}
                />
            )}
            <div role="alert">
                {review.notes.map(note => (
                    <NoteBox key={note.title} note={note} />
                ))}
            </div>
            {canSend && account.mode === 'live' && (
                <p className="tp:mt-3.5 tp:rounded-lg tp:bg-wait tp:px-3 tp:py-2.5 tp:font-semibold tp:text-black">
                    This is a live account and uses real money.
                </p>
            )}
            <div className={ACTIONS}>
                <Button
                    size="large"
                    className="tp:flex-1"
                    ref={back}
                    disabled={isSending}
                    onClick={onClose}
                >
                    {step === 'over' ? 'Close' : 'Go back'}
                </Button>
                {canSend && (
                    <Button
                        size="large"
                        look={LOOKS[review.tone]}
                        className="tp:flex-2"
                        disabled={isBusy}
                        aria-busy={isBusy}
                        onClick={onSend}
                    >
                        {isBusy && (
                            <Spinner
                                role="presentation"
                                aria-label={undefined}
                            />
                        )}
                        {isSending
                            ? 'Sending'
                            : isChecking
                              ? 'Checking'
                              : review.action}
                    </Button>
                )}
            </div>
        </Dialog>
    )
}

/** What is undefined is on its way. */
const Found = ({
    review: { head, about, figures, details, list },
}: {
    review: Review
}) => (
    <>
        {head !== null && (
            <p className={SUBJECT}>
                {head === undefined ? (
                    <Pending width="9ch" />
                ) : (
                    <OrderHead one={head} />
                )}
            </p>
        )}
        {about !== '' && (
            <p className="tp:text-muted-foreground">
                {about ?? <Pending width="20ch" />}
            </p>
        )}
        <Figures figures={figures} />
        <Details details={details} />
        {list.length > 0 && (
            <ul className="tp:mt-2.5 tp:max-h-[40vh] tp:divide-y tp:divide-border tp:overflow-y-auto tp:tabular-nums">
                {list.map(({ one, about: does, profit }) => (
                    <li
                        key={keyOf(one)}
                        className="tp:flex tp:items-baseline tp:justify-between tp:gap-4 tp:py-2"
                    >
                        <span>
                            <OrderHead one={one} />
                        </span>
                        {does && (
                            <span className="tp:text-right tp:text-muted-foreground">
                                {does}
                            </span>
                        )}
                        {profit !== undefined && (
                            <span data-way={wayOf(profit)}>
                                {profitText(profit)}
                            </span>
                        )}
                    </li>
                ))}
            </ul>
        )}
    </>
)

const keyOf = (one: Order | HeldPosition) => ('id' in one ? one.id : one.symbol)

/** What is around them says to a screen reader that one is new, so that it is said once. */
const NoteBox = ({ note: { kind, title, texts } }: { note: Note }) => (
    <Alert
        data-kind={kind}
        className="tp:my-2 tp:border-wait/50 tp:bg-wait/8 tp:text-[length:inherit] tp:data-[kind=stop]:border-down/60 tp:data-[kind=stop]:bg-down/10"
    >
        <AlertTitle className="tp:text-[16px] tp:font-bold">{title}</AlertTitle>
        {texts.map(text => (
            <AlertDescription
                key={text}
                className="tp:text-[length:inherit] tp:[overflow-wrap:anywhere] tp:text-foreground"
            >
                {text}
            </AlertDescription>
        ))}
    </Alert>
)
