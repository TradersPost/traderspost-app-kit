'use client'

import { Checkbox as CheckboxPrimitive } from '@base-ui/react/checkbox'
import { cn } from 'cn'
import { CheckIcon } from 'lucide-react'

function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
    return (
        <CheckboxPrimitive.Root
            data-slot="checkbox"
            className={cn(
                'tp:peer tp:relative tp:flex tp:size-4 tp:shrink-0 tp:items-center tp:justify-center tp:rounded-[4px] tp:border tp:border-input tp:transition-colors tp:outline-none tp:group-has-disabled/field:opacity-50 tp:group-has-[:focus-visible]/field-label:ring-0 tp:group-has-[:focus-visible]/field-label:not-data-checked:border-input tp:after:absolute tp:after:-inset-x-3 tp:after:-inset-y-2 tp:focus-visible:border-ring tp:focus-visible:ring-3 tp:focus-visible:ring-ring/50 tp:disabled:cursor-not-allowed tp:disabled:opacity-50 tp:aria-invalid:border-destructive tp:aria-invalid:ring-3 tp:aria-invalid:ring-destructive/20 tp:aria-invalid:aria-checked:border-primary tp:dark:bg-input/30 tp:dark:aria-invalid:border-destructive/50 tp:dark:aria-invalid:ring-destructive/40 tp:data-checked:border-primary tp:data-checked:bg-primary tp:data-checked:text-primary-foreground tp:group-has-[:focus-visible]/field-label:data-checked:border-primary tp:dark:data-checked:bg-primary',
                className,
            )}
            {...props}
        >
            <CheckboxPrimitive.Indicator
                data-slot="checkbox-indicator"
                className="tp:grid tp:place-content-center tp:text-current tp:transition-none tp:[&>svg]:size-3.5"
            >
                <CheckIcon />
            </CheckboxPrimitive.Indicator>
        </CheckboxPrimitive.Root>
    )
}

export { Checkbox }
