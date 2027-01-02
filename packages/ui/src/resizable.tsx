'use client'

import { cn } from 'cn'
import * as ResizablePrimitive from 'react-resizable-panels'

function ResizablePanelGroup({
    className,
    ...props
}: ResizablePrimitive.GroupProps) {
    return (
        <ResizablePrimitive.Group
            data-slot="resizable-panel-group"
            className={cn(
                'tp:flex tp:h-full tp:w-full tp:aria-[orientation=vertical]:flex-col',
                className,
            )}
            {...props}
        />
    )
}

function ResizablePanel({ ...props }: ResizablePrimitive.PanelProps) {
    return <ResizablePrimitive.Panel data-slot="resizable-panel" {...props} />
}

function ResizableHandle({
    withHandle,
    className,
    ...props
}: ResizablePrimitive.SeparatorProps & {
    withHandle?: boolean
}) {
    return (
        <ResizablePrimitive.Separator
            data-slot="resizable-handle"
            className={cn(
                'tp:relative tp:flex tp:w-px tp:items-center tp:justify-center tp:bg-border tp:ring-offset-background tp:after:absolute tp:after:inset-y-0 tp:after:left-1/2 tp:after:w-1 tp:after:-translate-x-1/2 tp:focus-visible:ring-1 tp:focus-visible:ring-ring tp:focus-visible:outline-hidden tp:aria-[orientation=horizontal]:h-px tp:aria-[orientation=horizontal]:w-full tp:aria-[orientation=horizontal]:after:left-0 tp:aria-[orientation=horizontal]:after:h-1 tp:aria-[orientation=horizontal]:after:w-full tp:aria-[orientation=horizontal]:after:translate-x-0 tp:aria-[orientation=horizontal]:after:-translate-y-1/2 tp:[&[aria-orientation=horizontal]>div]:rotate-90',
                className,
            )}
            {...props}
        >
            {withHandle && (
                <div className="tp:z-10 tp:flex tp:h-6 tp:w-1 tp:shrink-0 tp:rounded-lg tp:bg-border" />
            )}
        </ResizablePrimitive.Separator>
    )
}

export { ResizableHandle, ResizablePanel, ResizablePanelGroup }
