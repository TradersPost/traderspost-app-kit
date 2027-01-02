import { cn } from 'cn'

function Kbd({ className, ...props }: React.ComponentProps<'kbd'>) {
    return (
        <kbd
            data-slot="kbd"
            className={cn(
                'tp:pointer-events-none tp:inline-flex tp:h-5 tp:w-fit tp:min-w-5 tp:items-center tp:justify-center tp:gap-1 tp:rounded-sm tp:bg-muted tp:px-1 tp:font-sans tp:text-xs tp:font-medium tp:text-muted-foreground tp:select-none tp:in-data-[slot=tooltip-content]:bg-background/20 tp:in-data-[slot=tooltip-content]:text-background tp:dark:in-data-[slot=tooltip-content]:bg-background/10 tp:[&_svg:not([class*=size-])]:size-3',
                className,
            )}
            {...props}
        />
    )
}

function KbdGroup({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <kbd
            data-slot="kbd-group"
            className={cn('tp:inline-flex tp:items-center tp:gap-1', className)}
            {...props}
        />
    )
}

export { Kbd, KbdGroup }
