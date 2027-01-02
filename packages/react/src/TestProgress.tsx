import type { Backtest } from '@traderspost/runner'
import { stateText, testProblemText } from '@traderspost/runner/text'
import { cn } from 'cn'
import { Button } from './Button.tsx'
import { useStore } from './use-store.ts'
import { WorkBar } from './WorkBar.tsx'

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
            <div role="alert" className={cn('tp-test-problem', className)}>
                <p>{testProblemText(error)}</p>
                <Button onClick={() => test.run()}>Try again</Button>
            </div>
        )
    }
    return (
        <WorkBar
            label={stateText(test)}
            isBusy={state !== 'ready'}
            progress={progress}
            className={className}
        />
    )
}
