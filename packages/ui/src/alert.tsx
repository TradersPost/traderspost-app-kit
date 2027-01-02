import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

const alertVariants = cva(
    'tp:group/alert tp:relative tp:grid tp:w-full tp:gap-0.5 tp:rounded-lg tp:border tp:px-2.5 tp:py-2 tp:text-left tp:text-sm tp:has-data-[slot=alert-action]:relative tp:has-data-[slot=alert-action]:pr-18 tp:has-[>svg]:grid-cols-[auto_1fr] tp:has-[>svg]:gap-x-2 tp:*:[svg]:row-span-2 tp:*:[svg]:translate-y-0.5 tp:*:[svg]:text-current tp:*:[svg:not([class*=size-])]:size-4',
    {
        variants: {
            variant: {
                default: 'tp:bg-card tp:text-card-foreground',
                destructive:
                    'tp:bg-card tp:text-destructive tp:*:data-[slot=alert-description]:text-destructive/90 tp:*:[svg]:text-current',
            },
        },
        defaultVariants: {
            variant: 'default',
        },
    },
)

function Alert({
    className,
    variant,
    ...props
}: React.ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
    return (
        <div
            data-slot="alert"
            role="alert"
            className={cn(alertVariants({ variant }), className)}
            {...props}
        />
    )
}

function AlertTitle({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="alert-title"
            className={cn(
                'tp:font-medium tp:group-has-[>svg]/alert:col-start-2 tp:[&_a]:underline tp:[&_a]:underline-offset-3 tp:[&_a]:hover:text-foreground',
                className,
            )}
            {...props}
        />
    )
}

function AlertDescription({
    className,
    ...props
}: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="alert-description"
            className={cn(
                'tp:text-sm tp:text-balance tp:text-muted-foreground tp:md:text-pretty tp:[&_a]:underline tp:[&_a]:underline-offset-3 tp:[&_a]:hover:text-foreground tp:[&_p:not(:last-child)]:mb-4',
                className,
            )}
            {...props}
        />
    )
}

function AlertAction({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="alert-action"
            className={cn('tp:absolute tp:top-2 tp:right-2', className)}
            {...props}
        />
    )
}

export { Alert, AlertTitle, AlertDescription, AlertAction }
