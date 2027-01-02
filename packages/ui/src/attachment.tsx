import * as React from 'react'
import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

import { Button } from './button.tsx'

const attachmentVariants = cva(
    'tp:group/attachment tp:relative tp:flex tp:w-fit tp:max-w-full tp:min-w-0 tp:shrink-0 tp:flex-wrap tp:rounded-xl tp:border tp:bg-card tp:text-card-foreground tp:transition-colors tp:focus-within:ring-1 tp:focus-within:ring-ring/50 tp:has-[>a,>button]:hover:bg-muted/50 tp:data-[state=error]:border-destructive/30 tp:data-[state=idle]:border-dashed',
    {
        variants: {
            size: {
                default:
                    'tp:gap-2 tp:text-sm tp:has-data-[slot=attachment-content]:px-2.5 tp:has-data-[slot=attachment-content]:py-2 tp:has-data-[slot=attachment-media]:p-2',
                sm: 'tp:gap-2.5 tp:text-xs tp:has-data-[slot=attachment-content]:px-2 tp:has-data-[slot=attachment-content]:py-1.5 tp:has-data-[slot=attachment-media]:p-1.5',
                xs: 'tp:gap-1.5 tp:rounded-lg tp:text-xs tp:has-data-[slot=attachment-content]:px-1.5 tp:has-data-[slot=attachment-content]:py-1 tp:has-data-[slot=attachment-media]:p-1',
            },
            orientation: {
                horizontal: 'tp:min-w-40 tp:items-center',
                vertical:
                    'tp:w-24 tp:flex-col tp:has-data-[slot=attachment-content]:w-30',
            },
        },
    },
)

function Attachment({
    className,
    state = 'done',
    size = 'default',
    orientation = 'horizontal',
    ...props
}: React.ComponentProps<'div'> &
    VariantProps<typeof attachmentVariants> & {
        state?: 'idle' | 'uploading' | 'processing' | 'error' | 'done'
    }) {
    return (
        <div
            data-slot="attachment"
            data-state={state}
            data-size={size}
            data-orientation={orientation}
            className={cn(attachmentVariants({ size, orientation }), className)}
            {...props}
        />
    )
}

const attachmentMediaVariants = cva(
    'tp:relative tp:flex tp:aspect-square tp:w-10 tp:shrink-0 tp:items-center tp:justify-center tp:overflow-hidden tp:rounded-lg tp:bg-muted tp:text-foreground tp:group-data-[orientation=vertical]/attachment:w-full tp:group-data-[size=sm]/attachment:w-8 tp:group-data-[size=xs]/attachment:w-7 tp:group-data-[size=xs]/attachment:rounded-md tp:group-data-[state=error]/attachment:bg-destructive/10 tp:group-data-[state=error]/attachment:text-destructive tp:group-data-[orientation=vertical]/attachment:*:data-[slot=spinner]:size-6! tp:[&_svg]:pointer-events-none tp:[&_svg:not([class*=size-])]:size-4 tp:group-data-[orientation=vertical]/attachment:[&_svg:not([class*=size-])]:size-6 tp:group-data-[size=xs]/attachment:[&_svg:not([class*=size-])]:size-3.5',
    {
        variants: {
            variant: {
                icon: 'tp:',
                image: 'tp:opacity-60 tp:group-data-[state=done]/attachment:opacity-100 tp:group-data-[state=idle]/attachment:opacity-100 tp:*:[img]:aspect-square tp:*:[img]:w-full tp:*:[img]:object-cover',
            },
        },
        defaultVariants: {
            variant: 'icon',
        },
    },
)

function AttachmentMedia({
    className,
    variant = 'icon',
    ...props
}: React.ComponentProps<'div'> & VariantProps<typeof attachmentMediaVariants>) {
    return (
        <div
            data-slot="attachment-media"
            data-variant={variant}
            className={cn(attachmentMediaVariants({ variant }), className)}
            {...props}
        />
    )
}

function AttachmentContent({
    className,
    ...props
}: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="attachment-content"
            className={cn(
                'tp:max-w-full tp:min-w-0 tp:flex-1 tp:leading-tight tp:group-data-[orientation=vertical]/attachment:px-1',
                className,
            )}
            {...props}
        />
    )
}

function AttachmentTitle({
    className,
    ...props
}: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="attachment-title"
            className={cn(
                'tp:block tp:max-w-full tp:min-w-0 tp:truncate tp:font-medium tp:group-data-[state=processing]/attachment:shimmer tp:group-data-[state=uploading]/attachment:shimmer',
                className,
            )}
            {...props}
        />
    )
}

function AttachmentDescription({
    className,
    ...props
}: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="attachment-description"
            className={cn(
                'tp:mt-0.5 tp:block tp:min-w-0 tp:truncate tp:text-xs tp:text-muted-foreground tp:group-data-[state=error]/attachment:text-destructive/80',
                'tp:max-w-full',
                className,
            )}
            {...props}
        />
    )
}

function AttachmentActions({
    className,
    ...props
}: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="attachment-actions"
            className={cn(
                'tp:relative tp:z-20 tp:flex tp:shrink-0 tp:items-center tp:group-data-[orientation=vertical]/attachment:absolute tp:group-data-[orientation=vertical]/attachment:top-3 tp:group-data-[orientation=vertical]/attachment:right-3 tp:group-data-[orientation=vertical]/attachment:gap-1',
                className,
            )}
            {...props}
        />
    )
}

function AttachmentAction({
    className,
    variant,
    size = 'icon-xs',
    ...props
}: React.ComponentProps<typeof Button>) {
    return (
        <Button
            data-slot="attachment-action"
            variant={variant ?? 'ghost'}
            size={size}
            className={cn(className)}
            {...props}
        />
    )
}

function AttachmentTrigger({
    className,
    render,
    type,
    ...props
}: useRender.ComponentProps<'button'>) {
    return useRender({
        defaultTagName: 'button',
        props: mergeProps<'button'>(
            {
                type: render ? type : (type ?? 'button'),
                className: cn('absolute inset-0 z-10 outline-none', className),
            },
            props,
        ),
        render,
        state: {
            slot: 'attachment-trigger',
        },
    })
}

function AttachmentGroup({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="attachment-group"
            className={cn(
                'tp:flex tp:min-w-0 tp:scroll-fade-x tp:snap-x tp:snap-mandatory tp:scroll-px-1 tp:scrollbar-none tp:gap-3 tp:overflow-x-auto tp:overscroll-x-contain tp:py-1 tp:*:data-[slot=attachment]:flex-none tp:*:data-[slot=attachment]:snap-start',
                className,
            )}
            {...props}
        />
    )
}

export {
    Attachment,
    AttachmentGroup,
    AttachmentMedia,
    AttachmentContent,
    AttachmentTitle,
    AttachmentDescription,
    AttachmentActions,
    AttachmentAction,
    AttachmentTrigger,
}
