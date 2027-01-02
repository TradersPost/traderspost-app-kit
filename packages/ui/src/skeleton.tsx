import { cn } from 'cn'

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="skeleton"
            className={cn(
                'tp:animate-pulse tp:rounded-md tp:bg-muted',
                className,
            )}
            {...props}
        />
    )
}

export { Skeleton }
