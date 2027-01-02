import * as React from 'react'
import { cn } from 'cn'

function MessageGroup({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="message-group"
            className={cn('tp:flex tp:min-w-0 tp:flex-col tp:gap-2', className)}
            {...props}
        />
    )
}

function Message({
    className,
    align = 'start',
    ...props
}: React.ComponentProps<'div'> & { align?: 'start' | 'end' }) {
    return (
        <div
            data-slot="message"
            data-align={align}
            className={cn(
                'tp:group/message tp:relative tp:flex tp:w-full tp:min-w-0 tp:gap-2 tp:text-sm tp:data-[align=end]:flex-row-reverse',
                className,
            )}
            {...props}
        />
    )
}

function MessageAvatar({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="message-avatar"
            className={cn(
                'tp:flex tp:w-fit tp:min-w-8 tp:shrink-0 tp:items-center tp:justify-center tp:self-end tp:overflow-hidden tp:rounded-full tp:bg-muted tp:group-has-data-[slot=message-footer]/message:-translate-y-8',
                className,
            )}
            {...props}
        />
    )
}

function MessageContent({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="message-content"
            className={cn(
                'tp:flex tp:w-full tp:min-w-0 tp:flex-col tp:gap-2.5 tp:wrap-break-word tp:group-data-[align=end]/message:*:data-slot:self-end',
                className,
            )}
            {...props}
        />
    )
}

function MessageHeader({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="message-header"
            className={cn(
                'tp:flex tp:max-w-full tp:min-w-0 tp:items-center tp:px-3 tp:text-xs tp:font-medium tp:text-muted-foreground tp:group-has-data-[variant=ghost]/message:px-0',
                className,
            )}
            {...props}
        />
    )
}

function MessageFooter({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="message-footer"
            className={cn(
                'tp:flex tp:max-w-full tp:min-w-0 tp:items-center tp:px-3 tp:text-xs tp:font-medium tp:text-muted-foreground tp:group-has-data-[variant=ghost]/message:px-0 tp:group-data-[align=end]/message:justify-end',
                className,
            )}
            {...props}
        />
    )
}

export {
    MessageGroup,
    Message,
    MessageAvatar,
    MessageContent,
    MessageFooter,
    MessageHeader,
}
