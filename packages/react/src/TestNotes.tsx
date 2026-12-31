import type { Backtest } from '@traderspost/runner'
import { noteTexts, SIMULATED_TEXT } from '@traderspost/runner/text'
import { cx } from './looks.ts'
import { useStore } from './use-store.ts'

/** That it is only a simulation, and what the numbers alone do not tell. Show it wherever the result of a test is. */
export function TestNotes({
    test,
    className = '',
}: {
    test: Backtest
    className?: string
}) {
    useStore(test)

    return (
        <ul aria-label="Notes" className={cx('tp-test-notes', className)}>
            {(test.result === null ? [] : noteTexts(test.result)).map(text => (
                <li key={text}>{text}</li>
            ))}
            <li>{SIMULATED_TEXT}</li>
        </ul>
    )
}
