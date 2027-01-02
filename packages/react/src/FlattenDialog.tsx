import type { AccountBook } from '@traderspost/accounts'
import { listOf, plural, positionText } from '@traderspost/accounts/text'
import { useId } from 'react'
import { BrokerLogo } from './BrokerLogo.tsx'
import { Button } from './Button.tsx'
import { Dialog } from './Dialog.tsx'
import { ACTIONS, TITLE } from './looks.ts'

/** Asks before whole accounts are closed, with what is in each. Call `getOut` of `@traderspost/orders` or `flatten` of a copier on a yes. */
export function FlattenDialog({
    title,
    text,
    action = title,
    books,
    onAnswer,
}: {
    title: string
    /** What would happen. */
    text: string
    /** What the button says. */
    action?: string
    /** Of the accounts that would be closed. */
    books: AccountBook[]
    onAnswer: (isYes: boolean) => void
}) {
    const id = useId()

    return (
        <Dialog aria-labelledby={id} onClose={() => onAnswer(false)}>
            <h2 id={id} className={TITLE}>
                {title}
            </h2>
            <p className="tp:mx-0 tp:mt-1.5 tp:mb-3 tp:text-muted-foreground">
                {text}
            </p>
            <ul className="tp:m-0 tp:max-h-[45vh] tp:list-none tp:overflow-y-auto tp:p-0">
                {books.map(book => (
                    <li
                        key={book.account.key}
                        className="tp:grid tp:grid-cols-[auto_minmax(0,1fr)] tp:items-center tp:gap-x-2.5 tp:gap-y-0.5 tp:border-0 tp:border-t tp:border-solid tp:border-border tp:py-2.5"
                    >
                        <BrokerLogo name={book.account.broker} />
                        <strong>{book.account.label}</strong>
                        <span className="tp:col-start-2">
                            {contentOf(book)}
                        </span>
                    </li>
                ))}
            </ul>
            <div className={ACTIONS}>
                <Button
                    size="large"
                    className="tp:flex-1"
                    onClick={() => onAnswer(false)}
                >
                    Go back
                </Button>
                <Button
                    look="danger"
                    size="large"
                    className="tp:flex-2"
                    onClick={() => onAnswer(true)}
                >
                    {action}
                </Button>
            </div>
        </Dialog>
    )
}

function contentOf({ read, positions, working }: AccountBook): string {
    if (read !== 'ready') {
        return 'What it holds is not known'
    }
    const parts = [
        ...[...positions.values()].map(positionText),
        ...(working.length > 0 ? [plural(working.length, 'open order')] : []),
    ]

    return parts.length === 0 ? 'Flat already' : listOf(parts)
}
