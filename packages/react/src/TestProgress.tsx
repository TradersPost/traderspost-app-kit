import type { Backtest } from '@traderspost/runner'
import { stateText, testProblemText } from '@traderspost/runner/text'
import { Button } from './Button.tsx'
import { cx } from './looks.ts'
import { useStore } from './use-store.ts'

/** How far a test is, or why it did not work. It keeps its place when it is done, so that nothing below it moves. */
export function TestProgress({
    test,
    className = '',
}: {
    test: Backtest
    className?: string
}) {
    useStore(test)
    const { state, progress, error } = test
    if (state === 'failed') {
        return (
            <div role="alert" className={cx('tp-test-problem', className)}>
                <p>{testProblemText(error)}</p>
                <Button onClick={() => test.run()}>Try again</Button>
            </div>
        )
    }
    const isBusy = state !== 'ready'

    return (
        <progress
            className={cx('tp-test-progress', className)}
            aria-label={stateText(test)}
            aria-hidden={!isBusy}
            data-busy={isBusy || undefined}
            value={progress}
        />
    )
}
