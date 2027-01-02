import * as React from 'react'
import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

const markerVariants = cva(
    'tp:group/marker tp:relative tp:flex tp:min-h-4 tp:w-full tp:items-center tp:gap-2 tp:text-left tp:text-sm tp:text-muted-foreground tp:[&_svg:not([class*=size-])]:size-4 tp:[a]:underline tp:[a]:underline-offset-3 tp:[a]:hover:text-foreground',
    {
        variants: {
            variant: {
                default: 'tp:',
                separator:
                    'tp:before:mr-1 tp:before:h-px tp:before:min-w-0 tp:before:flex-1 tp:before:bg-border tp:after:ml-1 tp:after:h-px tp:after:min-w-0 tp:after:flex-1 tp:after:bg-border',
                border: 'tp:border-b tp:border-border tp:pb-2',
            },
        },
    },
)

function Marker({
    className,
    variant = 'default',
    render,
    ...props
}: useRender.ComponentProps<'div'> & VariantProps<typeof markerVariants>) {
    return useRender({
        defaultTagName: 'div',
        props: mergeProps<'div'>(
            {
                className: cn(markerVariants({ variant, className })),
            },
            props,
        ),
        render,
        state: {
            slot: 'marker',
            variant,
        },
    })
}

function MarkerIcon({ className, ...props }: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="marker-icon"
            aria-hidden="true"
            className={cn(
                'tp:size-4 tp:shrink-0 tp:[&_svg:not([class*=size-])]:size-4',
                className,
            )}
            {...props}
        />
    )
}

function MarkerContent({ className, ...props }: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="marker-content"
            className={cn(
                'tp:min-w-0 tp:wrap-break-word tp:group-data-[variant=separator]/marker:flex-none tp:group-data-[variant=separator]/marker:text-center tp:*:[a]:underline tp:*:[a]:underline-offset-3 tp:*:[a]:hover:text-foreground',
                className,
            )}
            {...props}
        />
    )
}

export { Marker, MarkerIcon, MarkerContent, markerVariants }
