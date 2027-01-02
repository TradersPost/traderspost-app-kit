import * as React from 'react'
import { Input as InputPrimitive } from '@base-ui/react/input'
import { cn } from 'cn'

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
    return (
        <InputPrimitive
            type={type}
            data-slot="input"
            className={cn(
                'tp:h-8 tp:w-full tp:min-w-0 tp:rounded-lg tp:border tp:border-input tp:bg-transparent tp:px-2.5 tp:py-1 tp:text-base tp:transition-colors tp:outline-none tp:file:inline-flex tp:file:h-6 tp:file:border-0 tp:file:bg-transparent tp:file:text-sm tp:file:font-medium tp:file:text-foreground tp:placeholder:text-muted-foreground tp:focus-visible:border-ring tp:focus-visible:ring-3 tp:focus-visible:ring-ring/50 tp:disabled:pointer-events-none tp:disabled:cursor-not-allowed tp:disabled:bg-input/50 tp:disabled:opacity-50 tp:aria-invalid:border-destructive tp:aria-invalid:ring-3 tp:aria-invalid:ring-destructive/20 tp:md:text-sm tp:dark:bg-input/30 tp:dark:disabled:bg-input/80 tp:dark:aria-invalid:border-destructive/50 tp:dark:aria-invalid:ring-destructive/40',
                className,
            )}
            {...props}
        />
    )
}

export { Input }
