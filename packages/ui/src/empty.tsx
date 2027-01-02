import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

function Empty({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="empty"
            className={cn(
                'tp:flex tp:w-full tp:min-w-0 tp:flex-1 tp:flex-col tp:items-center tp:justify-center tp:gap-4 tp:rounded-xl tp:border-dashed tp:p-6 tp:text-center tp:text-balance',
                className,
            )}
            {...props}
        />
    )
}

function EmptyHeader({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="empty-header"
            className={cn(
                'tp:flex tp:max-w-sm tp:flex-col tp:items-center tp:gap-2',
                className,
            )}
            {...props}
        />
    )
}

const emptyMediaVariants = cva(
    'tp:mb-2 tp:flex tp:shrink-0 tp:items-center tp:justify-center tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0',
    {
        variants: {
            variant: {
                default: 'tp:bg-transparent',
                icon: 'tp:flex tp:size-8 tp:shrink-0 tp:items-center tp:justify-center tp:rounded-lg tp:bg-muted tp:text-foreground tp:[&_svg:not([class*=size-])]:size-4',
            },
        },
        defaultVariants: {
            variant: 'default',
        },
    },
)

function EmptyMedia({
    className,
    variant = 'default',
    ...props
}: React.ComponentProps<'div'> & VariantProps<typeof emptyMediaVariants>) {
    return (
        <div
            data-slot="empty-icon"
            data-variant={variant}
            className={cn(emptyMediaVariants({ variant, className }))}
            {...props}
        />
    )
}

function EmptyTitle({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="empty-title"
            className={cn(
                'tp: tp:text-sm tp:font-medium tp:tracking-tight',
                className,
            )}
            {...props}
        />
    )
}

function EmptyDescription({ className, ...props }: React.ComponentProps<'p'>) {
    return (
        <div
            data-slot="empty-description"
            className={cn(
                'tp:text-sm/relaxed tp:text-muted-foreground tp:[&>a]:underline tp:[&>a]:underline-offset-4 tp:[&>a:hover]:text-primary',
                className,
            )}
            {...props}
        />
    )
}

function EmptyContent({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="empty-content"
            className={cn(
                'tp:flex tp:w-full tp:max-w-sm tp:min-w-0 tp:flex-col tp:items-center tp:gap-2.5 tp:text-sm tp:text-balance',
                className,
            )}
            {...props}
        />
    )
}

export {
    Empty,
    EmptyHeader,
    EmptyTitle,
    EmptyDescription,
    EmptyContent,
    EmptyMedia,
}
