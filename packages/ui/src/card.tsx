import * as React from 'react'
import { cn } from 'cn'

function Card({
    className,
    size = 'default',
    ...props
}: React.ComponentProps<'div'> & { size?: 'default' | 'sm' }) {
    return (
        <div
            data-slot="card"
            data-size={size}
            className={cn(
                'tp:group/card tp:flex tp:flex-col tp:gap-(--card-spacing) tp:overflow-hidden tp:rounded-xl tp:bg-card tp:py-(--card-spacing) tp:text-sm tp:text-card-foreground tp:ring-1 tp:ring-foreground/10 tp:[--card-spacing:--spacing(4)] tp:has-data-[slot=card-footer]:pb-0 tp:has-[>img:first-child]:pt-0 tp:data-[size=sm]:[--card-spacing:--spacing(3)] tp:data-[size=sm]:has-data-[slot=card-footer]:pb-0 tp:*:[img:first-child]:rounded-t-xl tp:*:[img:last-child]:rounded-b-xl',
                className,
            )}
            {...props}
        />
    )
}

function CardHeader({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="card-header"
            className={cn(
                'tp:group/card-header tp:@container/card-header tp:grid tp:auto-rows-min tp:items-start tp:gap-1 tp:rounded-t-xl tp:px-(--card-spacing) tp:has-data-[slot=card-action]:grid-cols-[1fr_auto] tp:has-data-[slot=card-description]:grid-rows-[auto_auto] tp:[.border-b]:pb-(--card-spacing)',
                className,
            )}
            {...props}
        />
    )
}

function CardTitle({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="card-title"
            className={cn(
                'tp: tp:text-base tp:leading-snug tp:font-medium tp:group-data-[size=sm]/card:text-sm',
                className,
            )}
            {...props}
        />
    )
}

function CardDescription({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="card-description"
            className={cn('tp:text-sm tp:text-muted-foreground', className)}
            {...props}
        />
    )
}

function CardAction({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="card-action"
            className={cn(
                'tp:col-start-2 tp:row-span-2 tp:row-start-1 tp:self-start tp:justify-self-end',
                className,
            )}
            {...props}
        />
    )
}

function CardContent({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="card-content"
            className={cn('tp:px-(--card-spacing)', className)}
            {...props}
        />
    )
}

function CardFooter({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="card-footer"
            className={cn(
                'tp:flex tp:items-center tp:rounded-b-xl tp:border-t tp:bg-muted/50 tp:p-(--card-spacing)',
                className,
            )}
            {...props}
        />
    )
}

export {
    Card,
    CardHeader,
    CardFooter,
    CardTitle,
    CardAction,
    CardDescription,
    CardContent,
}
