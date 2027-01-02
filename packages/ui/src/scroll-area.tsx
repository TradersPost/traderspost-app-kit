import * as React from 'react'
import { ScrollArea as ScrollAreaPrimitive } from '@base-ui/react/scroll-area'
import { cn } from 'cn'

function ScrollArea({
    className,
    children,
    ...props
}: ScrollAreaPrimitive.Root.Props) {
    return (
        <ScrollAreaPrimitive.Root
            data-slot="scroll-area"
            className={cn('tp:relative', className)}
            {...props}
        >
            <ScrollAreaPrimitive.Viewport
                data-slot="scroll-area-viewport"
                className="tp:size-full tp:rounded-[inherit] tp:transition-[color,box-shadow] tp:outline-none tp:focus-visible:ring-[3px] tp:focus-visible:ring-ring/50 tp:focus-visible:outline-1"
            >
                {children}
            </ScrollAreaPrimitive.Viewport>
            <ScrollBar />
            <ScrollAreaPrimitive.Corner />
        </ScrollAreaPrimitive.Root>
    )
}

function ScrollBar({
    className,
    orientation = 'vertical',
    ...props
}: ScrollAreaPrimitive.Scrollbar.Props) {
    return (
        <ScrollAreaPrimitive.Scrollbar
            data-slot="scroll-area-scrollbar"
            data-orientation={orientation}
            orientation={orientation}
            className={cn(
                'tp:flex tp:touch-none tp:p-px tp:transition-colors tp:select-none tp:data-horizontal:h-2.5 tp:data-horizontal:flex-col tp:data-horizontal:border-t tp:data-horizontal:border-t-transparent tp:data-vertical:h-full tp:data-vertical:w-2.5 tp:data-vertical:border-l tp:data-vertical:border-l-transparent',
                className,
            )}
            {...props}
        >
            <ScrollAreaPrimitive.Thumb
                data-slot="scroll-area-thumb"
                className="tp:relative tp:flex-1 tp:rounded-full tp:bg-border"
            />
        </ScrollAreaPrimitive.Scrollbar>
    )
}

export { ScrollArea, ScrollBar }
