import * as React from 'react'
import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

function BubbleGroup({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="bubble-group"
            className={cn('tp:flex tp:min-w-0 tp:flex-col tp:gap-2', className)}
            {...props}
        />
    )
}

const bubbleVariants = cva(
    'tp:group/bubble tp:relative tp:flex tp:w-fit tp:max-w-[80%] tp:min-w-0 tp:flex-col tp:gap-1 tp:group-data-[align=end]/message:self-end tp:data-[align=end]:self-end tp:data-[variant=ghost]:max-w-full',
    {
        variants: {
            variant: {
                default:
                    'tp:*:data-[slot=bubble-content]:bg-primary tp:*:data-[slot=bubble-content]:text-primary-foreground tp:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-primary/80',
                secondary:
                    'tp:*:data-[slot=bubble-content]:bg-secondary tp:*:data-[slot=bubble-content]:text-secondary-foreground tp:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]',
                muted: 'tp:*:data-[slot=bubble-content]:bg-muted tp:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-[color-mix(in_oklch,var(--muted),var(--foreground)_5%)]',
                tinted: 'tp:*:data-[slot=bubble-content]:bg-[oklch(from_var(--primary)_0.93_calc(c*0.4)_h)] tp:*:data-[slot=bubble-content]:text-foreground tp:dark:*:data-[slot=bubble-content]:bg-[oklch(from_var(--primary)_0.3_calc(c*0.4)_h)] tp:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-[oklch(from_var(--primary)_0.88_calc(c*0.5)_h)] tp:dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-[oklch(from_var(--primary)_0.35_calc(c*0.5)_h)]',
                outline:
                    'tp:*:data-[slot=bubble-content]:border-border tp:*:data-[slot=bubble-content]:bg-background tp:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-muted tp:[&>[data-slot=bubble-content]:is(button,a):hover]:text-foreground tp:dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-input/30',
                ghost: 'tp:border-none tp:*:data-[slot=bubble-content]:rounded-none tp:*:data-[slot=bubble-content]:bg-transparent tp:*:data-[slot=bubble-content]:p-0 tp:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-muted tp:[&>[data-slot=bubble-content]:is(button,a):hover]:text-foreground tp:dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-muted/50',
                destructive:
                    'tp:*:data-[slot=bubble-content]:bg-destructive/10 tp:*:data-[slot=bubble-content]:text-destructive tp:dark:*:data-[slot=bubble-content]:bg-destructive/20 tp:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-destructive/20 tp:dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-destructive/30',
            },
        },
        defaultVariants: {
            variant: 'default',
        },
    },
)

function Bubble({
    variant = 'default',
    align = 'start',
    className,
    ...props
}: React.ComponentProps<'div'> &
    VariantProps<typeof bubbleVariants> & {
        align?: 'start' | 'end'
    }) {
    return (
        <div
            data-slot="bubble"
            data-variant={variant}
            data-align={align}
            className={cn(bubbleVariants({ variant }), className)}
            {...props}
        />
    )
}

function BubbleContent({
    className,
    render,
    ...props
}: useRender.ComponentProps<'div'>) {
    return useRender({
        defaultTagName: 'div',
        props: mergeProps<'div'>(
            {
                className: cn(
                    'w-fit max-w-full min-w-0 overflow-hidden rounded-xl border border-transparent px-3 py-2 text-sm leading-relaxed wrap-break-word group-data-[align=end]/bubble:self-end [button]:text-left [button,a]:transition-colors [button,a]:outline-none [button,a]:focus-visible:border-ring [button,a]:focus-visible:ring-3 [button,a]:focus-visible:ring-ring/50',
                    className,
                ),
            },
            props,
        ),
        render,
        state: {
            slot: 'bubble-content',
        },
    })
}

const bubbleReactionsVariants = cva(
    'tp:absolute tp:z-10 tp:flex tp:w-fit tp:shrink-0 tp:items-center tp:justify-center tp:gap-1 tp:rounded-full tp:bg-muted tp:px-1.5 tp:py-0.5 tp:text-sm tp:ring-3 tp:ring-card tp:has-[button]:p-0',
    {
        variants: {
            side: {
                top: 'tp:top-0 tp:-translate-y-3/4',
                bottom: 'tp:bottom-0 tp:translate-y-3/4',
            },
            align: {
                start: 'tp:left-3',
                end: 'tp:right-3',
            },
        },
        defaultVariants: {
            side: 'bottom',
            align: 'end',
        },
    },
)

function BubbleReactions({
    side = 'bottom',
    align = 'end',
    className,
    ...props
}: React.ComponentProps<'div'> & {
    align?: 'start' | 'end'
    side?: 'top' | 'bottom'
}) {
    return (
        <div
            data-slot="bubble-reactions"
            data-align={align}
            data-side={side}
            className={cn(bubbleReactionsVariants({ side, align }), className)}
            {...props}
        />
    )
}

export { BubbleGroup, Bubble, BubbleContent, BubbleReactions }
