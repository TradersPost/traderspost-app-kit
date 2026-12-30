import type { HeldPosition } from '@traderspost/accounts'
import { profitText, wayOf } from '@traderspost/accounts/text'
import type { Asked, Confirmation } from '@traderspost/orders'
import { type Note, type Review, reviewOf } from '@traderspost/orders/text'
import type { Order } from '@traderspost/sdk'
import { useEffect, useRef } from 'react'
import { AccountLine } from './AccountLine.tsx'
import { Dialog } from './Dialog.tsx'
import { Details, Figures } from './Facts.tsx'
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
            className="tp-review"
            data-tone={
                (found === null && !isChecking) || found?.blocked.length
                    ? ''
                    : review.tone
            }
            aria-labelledby="tp-review-title"
            canClose={!isSending}
            onClose={onClose}
        >
            <h2 id="tp-review-title">{review.title}</h2>
            <AccountLine account={account} />
            {isChecking && (
                <p className="tp-hint" role="status" data-busy>
                    Checking with the broker
                </p>
            )}
            <Found review={review} />
            {review.choice !== null && (
                <label className="tp-check tp-review-choice">
                    <input
                        type="checkbox"
                        checked={review.choice.isOn}
                        disabled={isSending}
                        onChange={({ target }) => onChoose(target.checked)}
                    />
                    {review.choice.label}
                </label>
            )}
            <div role="alert">
                {review.notes.map(note => (
                    <NoteBox key={note.title} note={note} />
                ))}
            </div>
            {canSend && account.mode === 'live' && (
                <p className="tp-review-real">
                    This is a live account and uses real money.
                </p>
            )}
            <div className="tp-actions">
                <button
                    type="button"
                    ref={back}
                    disabled={isSending}
                    onClick={onClose}
                >
                    {step === 'over' ? 'Close' : 'Go back'}
                </button>
                {canSend && (
                    <button
                        type="button"
                        className="tp-review-send"
                        data-tone={review.tone}
                        disabled={isBusy}
                        aria-busy={isBusy}
                        onClick={onSend}
                    >
                        {isSending
                            ? 'Sending'
                            : isChecking
                              ? 'Checking'
                              : review.action}
                    </button>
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
            <p className="tp-head">
                {head === undefined ? (
                    <Pending width="9ch" />
                ) : (
                    <OrderHead one={head} />
                )}
            </p>
        )}
        {about !== '' && (
            <p className="tp-review-about">
                {about ?? <Pending width="20ch" />}
            </p>
        )}
        <Figures figures={figures} />
        <Details details={details} />
        {list.length > 0 && (
            <ul className="tp-review-list">
                {list.map(({ one, about: does, profit }) => (
                    <li key={keyOf(one)}>
                        <span>
                            <OrderHead one={one} />
                        </span>
                        {does && (
                            <span className="tp-review-about">{does}</span>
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

const NoteBox = ({ note: { kind, title, texts } }: { note: Note }) => (
    <div className="tp-review-box" data-kind={kind}>
        <strong>{title}</strong>
        {texts.map(text => (
            <p key={text}>{text}</p>
        ))}
    </div>
)
