import * as React from 'react'
import { cn } from 'cn'
import { ChevronDownIcon } from 'lucide-react'

type NativeSelectProps = Omit<React.ComponentProps<'select'>, 'size'> & {
    size?: 'sm' | 'default'
}

function NativeSelect({
    className,
    size = 'default',
    ...props
}: NativeSelectProps) {
    return (
        <div
            className={cn(
                'tp:group/native-select tp:relative tp:w-fit tp:has-[select:disabled]:opacity-50',
                className,
            )}
            data-slot="native-select-wrapper"
            data-size={size}
        >
            <select
                data-slot="native-select"
                data-size={size}
                className="tp:h-8 tp:w-full tp:min-w-0 tp:appearance-none tp:rounded-lg tp:border tp:border-input tp:bg-transparent tp:py-1 tp:pr-8 tp:pl-2.5 tp:text-sm tp:transition-colors tp:outline-none tp:select-none tp:selection:bg-primary tp:selection:text-primary-foreground tp:placeholder:text-muted-foreground tp:focus-visible:border-ring tp:focus-visible:ring-3 tp:focus-visible:ring-ring/50 tp:disabled:pointer-events-none tp:disabled:cursor-not-allowed tp:aria-invalid:border-destructive tp:aria-invalid:ring-3 tp:aria-invalid:ring-destructive/20 tp:data-[size=sm]:h-7 tp:data-[size=sm]:rounded-[min(var(--radius-md),10px)] tp:data-[size=sm]:py-0.5 tp:dark:bg-input/30 tp:dark:hover:bg-input/50 tp:dark:aria-invalid:border-destructive/50 tp:dark:aria-invalid:ring-destructive/40"
                {...props}
            />
            <ChevronDownIcon
                className="tp:pointer-events-none tp:absolute tp:top-1/2 tp:right-2.5 tp:size-4 tp:-translate-y-1/2 tp:text-muted-foreground tp:select-none"
                aria-hidden="true"
                data-slot="native-select-icon"
            />
        </div>
    )
}

function NativeSelectOption({
    className,
    ...props
}: React.ComponentProps<'option'>) {
    return (
        <option
            data-slot="native-select-option"
            className={cn('tp:bg-[Canvas] tp:text-[CanvasText]', className)}
            {...props}
        />
    )
}

function NativeSelectOptGroup({
    className,
    ...props
}: React.ComponentProps<'optgroup'>) {
    return (
        <optgroup
            data-slot="native-select-optgroup"
            className={cn('tp:bg-[Canvas] tp:text-[CanvasText]', className)}
            {...props}
        />
    )
}

export { NativeSelect, NativeSelectOptGroup, NativeSelectOption }
