'use client'

import { Progress as ProgressPrimitive } from '@base-ui/react/progress'
import { cn } from 'cn'

function Progress({
    className,
    children,
    value,
    ...props
}: ProgressPrimitive.Root.Props) {
    return (
        <ProgressPrimitive.Root
            value={value}
            data-slot="progress"
            className={cn('tp:flex tp:flex-wrap tp:gap-3', className)}
            {...props}
        >
            {children}
            <ProgressTrack>
                <ProgressIndicator />
            </ProgressTrack>
        </ProgressPrimitive.Root>
    )
}

function ProgressTrack({ className, ...props }: ProgressPrimitive.Track.Props) {
    return (
        <ProgressPrimitive.Track
            className={cn(
                'tp:relative tp:flex tp:h-1 tp:w-full tp:items-center tp:overflow-x-hidden tp:rounded-full tp:bg-muted',
                className,
            )}
            data-slot="progress-track"
            {...props}
        />
    )
}

function ProgressIndicator({
    className,
    ...props
}: ProgressPrimitive.Indicator.Props) {
    return (
        <ProgressPrimitive.Indicator
            data-slot="progress-indicator"
            className={cn(
                'tp:h-full tp:bg-primary tp:transition-all',
                className,
            )}
            {...props}
        />
    )
}

function ProgressLabel({ className, ...props }: ProgressPrimitive.Label.Props) {
    return (
        <ProgressPrimitive.Label
            className={cn('tp:text-sm tp:font-medium', className)}
            data-slot="progress-label"
            {...props}
        />
    )
}

function ProgressValue({ className, ...props }: ProgressPrimitive.Value.Props) {
    return (
        <ProgressPrimitive.Value
            className={cn(
                'tp:ml-auto tp:text-sm tp:text-muted-foreground tp:tabular-nums',
                className,
            )}
            data-slot="progress-value"
            {...props}
        />
    )
}

export {
    Progress,
    ProgressTrack,
    ProgressIndicator,
    ProgressLabel,
    ProgressValue,
}
