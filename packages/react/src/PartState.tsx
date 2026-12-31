import { messageOf } from '@traderspost/accounts'
import type { Part, Results } from '@traderspost/analytics'
import type { ReactNode } from 'react'
import { Button } from './Button.tsx'

/** One answer of the results: what failed with a button to try again, or what is there, dimmed while newer numbers are on their way. */
export const PartState = <Answer,>({
    results,
    part: { state, now, error },
    waiting,
    children,
}: {
    results: Results
    part: Part<Answer>
    /** What holds the place before the first answer. */
    waiting: ReactNode
    children: (now: Answer) => ReactNode
}) =>
    state === 'failed' ? (
        <div className="tp-result-none" role="alert">
            <p>Could not be read. {messageOf(error)}</p>
            <Button onClick={() => results.reload()}>Try again</Button>
        </div>
    ) : (
        <div className="tp-result-part" aria-busy={state === 'loading'}>
            {now === null ? waiting : children(now)}
        </div>
    )
