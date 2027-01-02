import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

const buttonVariants = cva(
    'tp:group/button tp:inline-flex tp:shrink-0 tp:items-center tp:justify-center tp:rounded-lg tp:border tp:border-transparent tp:bg-clip-padding tp:text-sm tp:font-medium tp:whitespace-nowrap tp:transition-all tp:outline-none tp:select-none tp:focus-visible:border-ring tp:focus-visible:ring-3 tp:focus-visible:ring-ring/50 tp:active:not-aria-[haspopup]:translate-y-px tp:disabled:pointer-events-none tp:disabled:opacity-50 tp:aria-invalid:border-destructive tp:aria-invalid:ring-3 tp:aria-invalid:ring-destructive/20 tp:dark:aria-invalid:border-destructive/50 tp:dark:aria-invalid:ring-destructive/40 tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0 tp:[&_svg:not([class*=size-])]:size-4',
    {
        variants: {
            variant: {
                default:
                    'tp:bg-primary tp:text-primary-foreground tp:hover:bg-primary/80',
                outline:
                    'tp:border-border tp:bg-background tp:hover:bg-muted tp:hover:text-foreground tp:aria-expanded:bg-muted tp:aria-expanded:text-foreground tp:dark:border-input tp:dark:bg-input/30 tp:dark:hover:bg-input/50',
                secondary:
                    'tp:bg-secondary tp:text-secondary-foreground tp:hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] tp:aria-expanded:bg-secondary tp:aria-expanded:text-secondary-foreground',
                ghost: 'tp:hover:bg-muted tp:hover:text-foreground tp:aria-expanded:bg-muted tp:aria-expanded:text-foreground tp:dark:hover:bg-muted/50',
                destructive:
                    'tp:bg-destructive/10 tp:text-destructive tp:hover:bg-destructive/20 tp:focus-visible:border-destructive/40 tp:focus-visible:ring-destructive/20 tp:dark:bg-destructive/20 tp:dark:hover:bg-destructive/30 tp:dark:focus-visible:ring-destructive/40',
                link: 'tp:text-primary tp:underline-offset-4 tp:hover:underline',
            },
            size: {
                default:
                    'tp:h-8 tp:gap-1.5 tp:px-2.5 tp:has-data-[icon=inline-end]:pr-2 tp:has-data-[icon=inline-start]:pl-2',
                xs: 'tp:h-6 tp:gap-1 tp:rounded-[min(var(--radius-md),10px)] tp:px-2 tp:text-xs tp:in-data-[slot=button-group]:rounded-lg tp:has-data-[icon=inline-end]:pr-1.5 tp:has-data-[icon=inline-start]:pl-1.5 tp:[&_svg:not([class*=size-])]:size-3',
                sm: 'tp:h-7 tp:gap-1 tp:rounded-[min(var(--radius-md),12px)] tp:px-2.5 tp:text-[0.8rem] tp:in-data-[slot=button-group]:rounded-lg tp:has-data-[icon=inline-end]:pr-1.5 tp:has-data-[icon=inline-start]:pl-1.5 tp:[&_svg:not([class*=size-])]:size-3.5',
                lg: 'tp:h-9 tp:gap-1.5 tp:px-2.5 tp:has-data-[icon=inline-end]:pr-2 tp:has-data-[icon=inline-start]:pl-2',
                icon: 'tp:size-8',
                'icon-xs':
                    'tp:size-6 tp:rounded-[min(var(--radius-md),10px)] tp:in-data-[slot=button-group]:rounded-lg tp:[&_svg:not([class*=size-])]:size-3',
                'icon-sm':
                    'tp:size-7 tp:rounded-[min(var(--radius-md),12px)] tp:in-data-[slot=button-group]:rounded-lg',
                'icon-lg': 'tp:size-9',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'default',
        },
    },
)

function Button({
    className,
    variant = 'default',
    size = 'default',
    ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
    return (
        <ButtonPrimitive
            data-slot="button"
            className={cn(buttonVariants({ variant, size, className }))}
            {...props}
        />
    )
}

export { Button, buttonVariants }
