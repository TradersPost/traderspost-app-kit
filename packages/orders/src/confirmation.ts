import {
    type Account,
    type AccountBook,
    mayHaveBeenSent,
    Store,
} from '@traderspost/accounts'
import { type Found, isWhole, type Sent, type What } from './what.ts'

/**
 * How it ended, when there is something to read:
 * - `unchecked`: the broker could not be asked. Nothing was sent
 * - `refused`: it was sent and not accepted, or not sent as it was over
 * - `unclear`: no answer came. The broker may have it, so nothing may send it again by itself
 * - `partly`: some of several did not go through
 */
export type End =
    | { kind: 'unchecked' | 'refused' | 'unclear'; error: unknown }
    | { kind: 'partly'; sent: Sent }

/** A question on its way: it is checked, can be sent once, and then there may be something to read before it goes. */
export interface Asked {
    account: Account
    /** What was asked, and after the check what the broker made of it. */
    what: What
    step: 'checking' | 'ready' | 'sending' | 'over'
    found: Found | null
    end: End | null
    /** Whether the exits of what is closed are canceled first. The person can choose, as long as nothing is sent. */
    cancelsExits: boolean
}

interface Question {
    what: What
    preview: () => Promise<Found>
    /** `asked` has what the person chose. */
    send: (asked: Asked) => Promise<Sent>
    /** Called when it went through. */
    onSent?: ((sent: Sent) => void) | undefined
    /** Called when the question is over, whatever the answer. */
    onEnd?: (() => void) | undefined
}

/** Whether there is nothing to do, as with no open orders to cancel. */
const isEmpty = (what: What): boolean =>
    (what.kind === 'cancelAll' && what.orders.length === 0) ||
    (what.kind === 'closeAll' && what.positions.length === 0)

/** Asks before anything is sent. Each question is sent once at most: after a failure it has to be asked again. */
export class Confirmation extends Store {
    asked: Asked | null = null
    #question: Question | null = null
    #book: AccountBook
    #onSent: (what: What, sent: Sent) => void

    constructor(
        book: AccountBook,
        onSent: (what: What, sent: Sent) => void = () => {},
    ) {
        super()
        this.#book = book
        this.#onSent = onSent
    }

    #tell(asked: Asked, change: Partial<Asked>): void {
        Object.assign(asked, change)
        this.changed()
    }

    async ask(account: Account, question: Question): Promise<void> {
        this.close()
        if (this.asked !== null) {
            // The answer to the one before is still on its way.
            question.onEnd?.()

            return
        }
        const asked: Asked = {
            account,
            what: question.what,
            step: 'checking',
            found: null,
            end: null,
            cancelsExits: true,
        }
        this.asked = asked
        this.#question = question
        this.changed()
        try {
            const found = await question.preview()
            this.#tell(asked, {
                what: found.what,
                step:
                    found.blocked.length > 0 || isEmpty(found.what)
                        ? 'over'
                        : 'ready',
                found,
            })
        } catch (error) {
            this.#tell(asked, {
                step: 'over',
                end: { kind: 'unchecked', error },
            })
        }
    }

    /** What the person chose for the exits of what is closed. It changes nothing once it is sent. */
    chooseCancel(cancelsExits: boolean): void {
        const { asked } = this
        if (asked?.step === 'checking' || asked?.step === 'ready') {
            this.#tell(asked, { cancelsExits })
        }
    }

    /** Goes back. While it is sent the answer has to be waited for. */
    close(): void {
        if (this.asked === null || this.asked.step === 'sending') {
            return
        }
        const question = this.#question
        this.asked = null
        this.#question = null
        question?.onEnd?.()
        this.changed()
    }

    /** The person said yes. Only what was checked and shown is sent, and only once. */
    async send(): Promise<void> {
        const { asked } = this
        const question = this.#question
        if (asked?.step !== 'ready' || question === null) {
            return
        }
        this.#tell(asked, { step: 'sending' })
        let sent: Sent
        try {
            sent = await question.send(asked)
        } catch (error) {
            this.#settle(asked, {
                kind: mayHaveBeenSent(error) ? 'unclear' : 'refused',
                error,
            })

            return
        }
        if (!isWhole(sent)) {
            this.#settle(asked, { kind: 'partly', sent })

            return
        }
        this.#tell(asked, { step: 'over' })
        this.close()
        question.onSent?.(sent)
        this.#onSent(asked.what, sent)
        if (this.#book.link !== 'live') {
            this.#book.load()
        }
    }

    /** It is over, and there is something to read before it goes. */
    #settle(asked: Asked, end: End): void {
        this.#tell(asked, { step: 'over', end })
        this.#book.load()
    }
}
