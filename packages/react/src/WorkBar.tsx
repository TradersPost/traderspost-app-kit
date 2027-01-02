import { Progress } from '@traderspost/ui/progress'
import { cn } from 'cn'

/** How far a test or a study is. It keeps its place when it is done, so that nothing below it moves, and one that is over at once is not shown. */
export const WorkBar = ({
    label,
    isBusy,
    progress,
    className,
}: {
    label: string
    isBusy: boolean
    /** From 0 to 1. */
    progress: number
    className?: string
}) => (
    <Progress
        aria-label={label}
        aria-hidden={!isBusy}
        value={Math.round(progress * 100)}
        className={cn(
            'tp:transition-opacity',
            isBusy ? 'tp:delay-150' : 'tp:opacity-0',
            className,
        )}
    />
)
