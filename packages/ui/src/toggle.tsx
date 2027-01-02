import { Toggle as TogglePrimitive } from '@base-ui/react/toggle'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

const toggleVariants = cva(
    'tp:group/toggle tp:inline-flex tp:items-center tp:justify-center tp:gap-1 tp:rounded-lg tp:text-sm tp:font-medium tp:whitespace-nowrap tp:transition-all tp:outline-none tp:hover:bg-muted tp:hover:text-foreground tp:focus-visible:border-ring tp:focus-visible:ring-[3px] tp:focus-visible:ring-ring/50 tp:disabled:pointer-events-none tp:disabled:opacity-50 tp:aria-invalid:border-destructive tp:aria-invalid:ring-destructive/20 tp:aria-pressed:bg-muted tp:data-[state=on]:bg-muted tp:dark:aria-invalid:ring-destructive/40 tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0 tp:[&_svg:not([class*=size-])]:size-4',
    {
        variants: {
            variant: {
                default: 'tp:bg-transparent',
                outline:
                    'tp:border tp:border-input tp:bg-transparent tp:hover:bg-muted',
            },
            size: {
                default:
                    'tp:h-8 tp:min-w-8 tp:px-2.5 tp:has-data-[icon=inline-end]:pr-2 tp:has-data-[icon=inline-start]:pl-2',
                sm: 'tp:h-7 tp:min-w-7 tp:rounded-[min(var(--radius-md),12px)] tp:px-2.5 tp:text-[0.8rem] tp:has-data-[icon=inline-end]:pr-1.5 tp:has-data-[icon=inline-start]:pl-1.5 tp:[&_svg:not([class*=size-])]:size-3.5',
                lg: 'tp:h-9 tp:min-w-9 tp:px-2.5 tp:has-data-[icon=inline-end]:pr-2 tp:has-data-[icon=inline-start]:pl-2',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'default',
        },
    },
)

function Toggle({
    className,
    variant = 'default',
    size = 'default',
    ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
    return (
        <TogglePrimitive
            data-slot="toggle"
            className={cn(toggleVariants({ variant, size, className }))}
            {...props}
        />
    )
}

export { Toggle, toggleVariants }
