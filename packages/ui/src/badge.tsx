import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

const badgeVariants = cva(
    'tp:group/badge tp:inline-flex tp:h-5 tp:w-fit tp:shrink-0 tp:items-center tp:justify-center tp:gap-1 tp:overflow-hidden tp:rounded-4xl tp:border tp:border-transparent tp:px-2 tp:py-0.5 tp:text-xs tp:font-medium tp:whitespace-nowrap tp:transition-all tp:focus-visible:border-ring tp:focus-visible:ring-[3px] tp:focus-visible:ring-ring/50 tp:has-data-[icon=inline-end]:pr-1.5 tp:has-data-[icon=inline-start]:pl-1.5 tp:aria-invalid:border-destructive tp:aria-invalid:ring-destructive/20 tp:dark:aria-invalid:ring-destructive/40 tp:[&>svg]:pointer-events-none tp:[&>svg]:size-3!',
    {
        variants: {
            variant: {
                default:
                    'tp:bg-primary tp:text-primary-foreground tp:[a]:hover:bg-primary/80',
                secondary:
                    'tp:bg-secondary tp:text-secondary-foreground tp:[a]:hover:bg-secondary/80',
                destructive:
                    'tp:bg-destructive/10 tp:text-destructive tp:focus-visible:ring-destructive/20 tp:dark:bg-destructive/20 tp:dark:focus-visible:ring-destructive/40 tp:[a]:hover:bg-destructive/20',
                outline:
                    'tp:border-border tp:text-foreground tp:[a]:hover:bg-muted tp:[a]:hover:text-muted-foreground',
                ghost: 'tp:hover:bg-muted tp:hover:text-muted-foreground tp:dark:hover:bg-muted/50',
                link: 'tp:text-primary tp:underline-offset-4 tp:hover:underline',
            },
        },
        defaultVariants: {
            variant: 'default',
        },
    },
)

function Badge({
    className,
    variant = 'default',
    render,
    ...props
}: useRender.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
    return useRender({
        defaultTagName: 'span',
        props: mergeProps<'span'>(
            {
                className: cn(badgeVariants({ variant }), className),
            },
            props,
        ),
        render,
        state: {
            slot: 'badge',
            variant,
        },
    })
}

export { Badge, badgeVariants }
