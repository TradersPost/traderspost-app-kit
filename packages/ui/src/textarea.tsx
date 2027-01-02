import * as React from 'react'
import { cn } from 'cn'

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
    return (
        <textarea
            data-slot="textarea"
            className={cn(
                'tp:flex tp:field-sizing-content tp:min-h-16 tp:w-full tp:rounded-lg tp:border tp:border-input tp:bg-transparent tp:px-2.5 tp:py-2 tp:text-base tp:transition-colors tp:outline-none tp:placeholder:text-muted-foreground tp:focus-visible:border-ring tp:focus-visible:ring-3 tp:focus-visible:ring-ring/50 tp:disabled:cursor-not-allowed tp:disabled:bg-input/50 tp:disabled:opacity-50 tp:aria-invalid:border-destructive tp:aria-invalid:ring-3 tp:aria-invalid:ring-destructive/20 tp:md:text-sm tp:dark:bg-input/30 tp:dark:disabled:bg-input/80 tp:dark:aria-invalid:border-destructive/50 tp:dark:aria-invalid:ring-destructive/40',
                className,
            )}
            {...props}
        />
    )
}

export { Textarea }
