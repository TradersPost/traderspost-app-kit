import { Radio as RadioPrimitive } from '@base-ui/react/radio'
import { RadioGroup as RadioGroupPrimitive } from '@base-ui/react/radio-group'
import { cn } from 'cn'

function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
    return (
        <RadioGroupPrimitive
            data-slot="radio-group"
            className={cn('tp:grid tp:w-full tp:gap-2', className)}
            {...props}
        />
    )
}

function RadioGroupItem({ className, ...props }: RadioPrimitive.Root.Props) {
    return (
        <RadioPrimitive.Root
            data-slot="radio-group-item"
            className={cn(
                'tp:group/radio-group-item tp:peer tp:relative tp:flex tp:aspect-square tp:size-4 tp:shrink-0 tp:rounded-full tp:border tp:border-input tp:outline-none tp:group-has-[:focus-visible]/field-label:ring-0 tp:group-has-[:focus-visible]/field-label:not-data-checked:border-input tp:after:absolute tp:after:-inset-x-3 tp:after:-inset-y-2 tp:focus-visible:border-ring tp:focus-visible:ring-3 tp:focus-visible:ring-ring/50 tp:disabled:cursor-not-allowed tp:disabled:opacity-50 tp:aria-invalid:border-destructive tp:aria-invalid:ring-3 tp:aria-invalid:ring-destructive/20 tp:aria-invalid:aria-checked:border-primary tp:dark:bg-input/30 tp:dark:aria-invalid:border-destructive/50 tp:dark:aria-invalid:ring-destructive/40 tp:data-checked:border-primary tp:data-checked:bg-primary tp:data-checked:text-primary-foreground tp:group-has-[:focus-visible]/field-label:data-checked:border-primary tp:dark:data-checked:bg-primary',
                className,
            )}
            {...props}
        >
            <RadioPrimitive.Indicator
                data-slot="radio-group-indicator"
                className="tp:flex tp:size-4 tp:items-center tp:justify-center"
            >
                <span className="tp:absolute tp:top-1/2 tp:left-1/2 tp:size-2 tp:-translate-x-1/2 tp:-translate-y-1/2 tp:rounded-full tp:bg-primary-foreground" />
            </RadioPrimitive.Indicator>
        </RadioPrimitive.Root>
    )
}

export { RadioGroup, RadioGroupItem }
