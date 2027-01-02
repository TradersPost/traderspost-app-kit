import * as React from 'react'
import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

import { Separator } from './separator.tsx'

function ItemGroup({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            role="list"
            data-slot="item-group"
            className={cn(
                'tp:group/item-group tp:flex tp:w-full tp:flex-col tp:gap-4 tp:has-data-[size=sm]:gap-2.5 tp:has-data-[size=xs]:gap-2',
                className,
            )}
            {...props}
        />
    )
}

function ItemSeparator({
    className,
    ...props
}: React.ComponentProps<typeof Separator>) {
    return (
        <Separator
            data-slot="item-separator"
            orientation="horizontal"
            className={cn('tp:my-2', className)}
            {...props}
        />
    )
}

const itemVariants = cva(
    'tp:group/item tp:flex tp:w-full tp:flex-wrap tp:items-center tp:rounded-lg tp:border tp:text-sm tp:transition-colors tp:duration-100 tp:outline-none tp:focus-visible:border-ring tp:focus-visible:ring-[3px] tp:focus-visible:ring-ring/50 tp:[a]:transition-colors tp:[a]:hover:bg-muted',
    {
        variants: {
            variant: {
                default: 'tp:border-transparent',
                outline: 'tp:border-border',
                muted: 'tp:border-transparent tp:bg-muted/50',
            },
            size: {
                default: 'tp:gap-2.5 tp:px-3 tp:py-2.5',
                sm: 'tp:gap-2.5 tp:px-3 tp:py-2.5',
                xs: 'tp:gap-2 tp:px-2.5 tp:py-2 tp:in-data-[slot=dropdown-menu-content]:p-0 tp:in-data-[slot=menu-content]:p-0',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'default',
        },
    },
)

function Item({
    className,
    variant = 'default',
    size = 'default',
    render,
    ...props
}: useRender.ComponentProps<'div'> & VariantProps<typeof itemVariants>) {
    return useRender({
        defaultTagName: 'div',
        props: mergeProps<'div'>(
            {
                className: cn(itemVariants({ variant, size, className })),
            },
            props,
        ),
        render,
        state: {
            slot: 'item',
            variant,
            size,
        },
    })
}

const itemMediaVariants = cva(
    'tp:flex tp:shrink-0 tp:items-center tp:justify-center tp:gap-2 tp:group-has-data-[slot=item-description]/item:translate-y-0.5 tp:group-has-data-[slot=item-description]/item:self-start tp:[&_svg]:pointer-events-none',
    {
        variants: {
            variant: {
                default: 'tp:bg-transparent',
                icon: 'tp:[&_svg:not([class*=size-])]:size-4',
                image: 'tp:size-10 tp:overflow-hidden tp:rounded-sm tp:group-data-[size=sm]/item:size-8 tp:group-data-[size=xs]/item:size-6 tp:[&_img]:size-full tp:[&_img]:object-cover',
            },
        },
        defaultVariants: {
            variant: 'default',
        },
    },
)

function ItemMedia({
    className,
    variant = 'default',
    ...props
}: React.ComponentProps<'div'> & VariantProps<typeof itemMediaVariants>) {
    return (
        <div
            data-slot="item-media"
            data-variant={variant}
            className={cn(itemMediaVariants({ variant, className }))}
            {...props}
        />
    )
}

function ItemContent({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="item-content"
            className={cn(
                'tp:flex tp:flex-1 tp:flex-col tp:gap-1 tp:group-data-[size=xs]/item:gap-0 tp:[&+[data-slot=item-content]]:flex-none',
                className,
            )}
            {...props}
        />
    )
}

function ItemTitle({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="item-title"
            className={cn(
                'tp:line-clamp-1 tp:flex tp:w-fit tp:items-center tp:gap-2 tp:text-sm tp:leading-snug tp:font-medium tp:underline-offset-4',
                className,
            )}
            {...props}
        />
    )
}

function ItemDescription({ className, ...props }: React.ComponentProps<'p'>) {
    return (
        <p
            data-slot="item-description"
            className={cn(
                'tp:line-clamp-2 tp:text-left tp:text-sm tp:leading-normal tp:font-normal tp:text-muted-foreground tp:group-data-[size=xs]/item:text-xs tp:[&>a]:underline tp:[&>a]:underline-offset-4 tp:[&>a:hover]:text-primary',
                className,
            )}
            {...props}
        />
    )
}

function ItemActions({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="item-actions"
            className={cn('tp:flex tp:items-center tp:gap-2', className)}
            {...props}
        />
    )
}

function ItemHeader({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="item-header"
            className={cn(
                'tp:flex tp:basis-full tp:items-center tp:justify-between tp:gap-2',
                className,
            )}
            {...props}
        />
    )
}

function ItemFooter({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="item-footer"
            className={cn(
                'tp:flex tp:basis-full tp:items-center tp:justify-between tp:gap-2',
                className,
            )}
            {...props}
        />
    )
}

export {
    Item,
    ItemMedia,
    ItemContent,
    ItemActions,
    ItemGroup,
    ItemSeparator,
    ItemTitle,
    ItemDescription,
    ItemHeader,
    ItemFooter,
}
