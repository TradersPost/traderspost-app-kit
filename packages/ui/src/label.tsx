'use client'

import * as React from 'react'
import { cn } from 'cn'

function Label({ className, ...props }: React.ComponentProps<'label'>) {
    return (
        <label
            data-slot="label"
            className={cn(
                'tp:flex tp:items-center tp:gap-2 tp:text-sm tp:leading-none tp:font-medium tp:select-none tp:group-data-[disabled=true]:pointer-events-none tp:group-data-[disabled=true]:opacity-50 tp:peer-disabled:cursor-not-allowed tp:peer-disabled:opacity-50',
                className,
            )}
            {...props}
        />
    )
}

export { Label }
