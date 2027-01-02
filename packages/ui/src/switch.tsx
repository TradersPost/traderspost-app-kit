'use client'

import { Switch as SwitchPrimitive } from '@base-ui/react/switch'
import { cn } from 'cn'

function Switch({
    className,
    size = 'default',
    ...props
}: SwitchPrimitive.Root.Props & {
    size?: 'sm' | 'default'
}) {
    return (
        <SwitchPrimitive.Root
            data-slot="switch"
            data-size={size}
            className={cn(
                'tp:peer tp:group/switch tp:relative tp:inline-flex tp:shrink-0 tp:items-center tp:rounded-full tp:border tp:border-transparent tp:transition-all tp:outline-none tp:group-has-[:focus-visible]/field-label:border-transparent tp:group-has-[:focus-visible]/field-label:ring-0 tp:after:absolute tp:after:-inset-x-3 tp:after:-inset-y-2 tp:focus-visible:border-ring tp:focus-visible:ring-3 tp:focus-visible:ring-ring/50 tp:aria-invalid:border-destructive tp:aria-invalid:ring-3 tp:aria-invalid:ring-destructive/20 tp:data-[size=default]:h-[18.4px] tp:data-[size=default]:w-[32px] tp:data-[size=sm]:h-[14px] tp:data-[size=sm]:w-[24px] tp:dark:aria-invalid:border-destructive/50 tp:dark:aria-invalid:ring-destructive/40 tp:data-checked:bg-primary tp:data-unchecked:bg-input tp:dark:data-unchecked:bg-input/80 tp:data-disabled:cursor-not-allowed tp:data-disabled:opacity-50',
                className,
            )}
            {...props}
        >
            <SwitchPrimitive.Thumb
                data-slot="switch-thumb"
                className="tp:pointer-events-none tp:block tp:rounded-full tp:bg-background tp:ring-0 tp:transition-transform tp:group-data-[size=default]/switch:size-4 tp:group-data-[size=sm]/switch:size-3 tp:group-data-[size=default]/switch:data-checked:translate-x-[calc(100%-2px)] tp:group-data-[size=sm]/switch:data-checked:translate-x-[calc(100%-2px)] tp:dark:data-checked:bg-primary-foreground tp:group-data-[size=default]/switch:data-unchecked:translate-x-0 tp:group-data-[size=sm]/switch:data-unchecked:translate-x-0 tp:dark:data-unchecked:bg-foreground"
            />
        </SwitchPrimitive.Root>
    )
}

export { Switch }
