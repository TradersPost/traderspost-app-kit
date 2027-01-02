import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

import { Separator } from './separator.tsx'

const buttonGroupVariants = cva(
    'tp:flex tp:w-fit tp:items-stretch tp:*:focus-visible:relative tp:*:focus-visible:z-10 tp:has-[>[data-slot=button-group]]:gap-2 tp:has-[select[aria-hidden=true]:last-child]:[&>[data-slot=select-trigger]:last-of-type]:rounded-r-lg tp:[&>[data-slot=select-trigger]:not([class*=w-])]:w-fit tp:[&>input]:flex-1',
    {
        variants: {
            orientation: {
                horizontal:
                    'tp:*:data-slot:rounded-r-none tp:[&>[data-slot]:not(:has(~[data-slot]))]:rounded-r-lg! tp:[&>[data-slot]~[data-slot]]:rounded-l-none tp:[&>[data-slot]~[data-slot]]:border-l-0',
                vertical:
                    'tp:flex-col tp:*:data-slot:rounded-b-none tp:[&>[data-slot]:not(:has(~[data-slot]))]:rounded-b-lg! tp:[&>[data-slot]~[data-slot]]:rounded-t-none tp:[&>[data-slot]~[data-slot]]:border-t-0',
            },
        },
        defaultVariants: {
            orientation: 'horizontal',
        },
    },
)

function ButtonGroup({
    className,
    orientation,
    ...props
}: React.ComponentProps<'div'> & VariantProps<typeof buttonGroupVariants>) {
    return (
        <div
            role="group"
            data-slot="button-group"
            data-orientation={orientation}
            className={cn(buttonGroupVariants({ orientation }), className)}
            {...props}
        />
    )
}

function ButtonGroupText({
    className,
    render,
    ...props
}: useRender.ComponentProps<'div'>) {
    return useRender({
        defaultTagName: 'div',
        props: mergeProps<'div'>(
            {
                className: cn(
                    "flex items-center gap-2 rounded-lg border bg-muted px-2.5 text-sm font-medium [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4",
                    className,
                ),
            },
            props,
        ),
        render,
        state: {
            slot: 'button-group-text',
        },
    })
}

function ButtonGroupSeparator({
    className,
    orientation = 'vertical',
    ...props
}: React.ComponentProps<typeof Separator>) {
    return (
        <Separator
            data-slot="button-group-separator"
            orientation={orientation}
            className={cn(
                'tp:relative tp:self-stretch tp:bg-input tp:data-horizontal:mx-px tp:data-horizontal:w-auto tp:data-vertical:my-px tp:data-vertical:h-auto',
                className,
            )}
            {...props}
        />
    )
}

export {
    ButtonGroup,
    ButtonGroupSeparator,
    ButtonGroupText,
    buttonGroupVariants,
}
