import * as React from 'react'
import { Dialog as SheetPrimitive } from '@base-ui/react/dialog'
import { cn } from 'cn'

import { Button } from './button.tsx'
import { XIcon } from 'lucide-react'

function Sheet({ ...props }: SheetPrimitive.Root.Props) {
    return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

function SheetTrigger({ ...props }: SheetPrimitive.Trigger.Props) {
    return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose({ ...props }: SheetPrimitive.Close.Props) {
    return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetPortal({ ...props }: SheetPrimitive.Portal.Props) {
    return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />
}

function SheetOverlay({ className, ...props }: SheetPrimitive.Backdrop.Props) {
    return (
        <SheetPrimitive.Backdrop
            data-slot="sheet-overlay"
            className={cn(
                'tp:fixed tp:inset-0 tp:z-50 tp:bg-black/10 tp:transition-opacity tp:duration-150 tp:data-ending-style:opacity-0 tp:data-starting-style:opacity-0 tp:supports-backdrop-filter:backdrop-blur-xs',
                className,
            )}
            {...props}
        />
    )
}

function SheetContent({
    className,
    children,
    side = 'right',
    showCloseButton = true,
    ...props
}: SheetPrimitive.Popup.Props & {
    side?: 'top' | 'right' | 'bottom' | 'left'
    showCloseButton?: boolean
}) {
    return (
        <SheetPortal>
            <SheetOverlay />
            <SheetPrimitive.Popup
                data-slot="sheet-content"
                data-side={side}
                className={cn(
                    'tp:fixed tp:z-50 tp:flex tp:flex-col tp:gap-4 tp:bg-popover tp:bg-clip-padding tp:text-sm tp:text-popover-foreground tp:shadow-lg tp:transition tp:duration-200 tp:ease-in-out tp:data-ending-style:opacity-0 tp:data-starting-style:opacity-0 tp:data-[side=bottom]:inset-x-0 tp:data-[side=bottom]:bottom-0 tp:data-[side=bottom]:h-auto tp:data-[side=bottom]:border-t tp:data-[side=bottom]:data-ending-style:translate-y-[2.5rem] tp:data-[side=bottom]:data-starting-style:translate-y-[2.5rem] tp:data-[side=left]:inset-y-0 tp:data-[side=left]:left-0 tp:data-[side=left]:h-full tp:data-[side=left]:w-3/4 tp:data-[side=left]:border-r tp:data-[side=left]:data-ending-style:translate-x-[-2.5rem] tp:data-[side=left]:data-starting-style:translate-x-[-2.5rem] tp:data-[side=right]:inset-y-0 tp:data-[side=right]:right-0 tp:data-[side=right]:h-full tp:data-[side=right]:w-3/4 tp:data-[side=right]:border-l tp:data-[side=right]:data-ending-style:translate-x-[2.5rem] tp:data-[side=right]:data-starting-style:translate-x-[2.5rem] tp:data-[side=top]:inset-x-0 tp:data-[side=top]:top-0 tp:data-[side=top]:h-auto tp:data-[side=top]:border-b tp:data-[side=top]:data-ending-style:translate-y-[-2.5rem] tp:data-[side=top]:data-starting-style:translate-y-[-2.5rem] tp:data-[side=left]:sm:max-w-sm tp:data-[side=right]:sm:max-w-sm',
                    className,
                )}
                {...props}
            >
                {children}
                {showCloseButton && (
                    <SheetPrimitive.Close
                        data-slot="sheet-close"
                        render={
                            <Button
                                variant="ghost"
                                className="tp:absolute tp:top-3 tp:right-3"
                                size="icon-sm"
                            />
                        }
                    >
                        <XIcon />
                        <span className="tp:sr-only">Close</span>
                    </SheetPrimitive.Close>
                )}
            </SheetPrimitive.Popup>
        </SheetPortal>
    )
}

function SheetHeader({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="sheet-header"
            className={cn('tp:flex tp:flex-col tp:gap-0.5 tp:p-4', className)}
            {...props}
        />
    )
}

function SheetFooter({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="sheet-footer"
            className={cn(
                'tp:mt-auto tp:flex tp:flex-col tp:gap-2 tp:p-4',
                className,
            )}
            {...props}
        />
    )
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
    return (
        <SheetPrimitive.Title
            data-slot="sheet-title"
            className={cn(
                'tp: tp:text-base tp:font-medium tp:text-foreground',
                className,
            )}
            {...props}
        />
    )
}

function SheetDescription({
    className,
    ...props
}: SheetPrimitive.Description.Props) {
    return (
        <SheetPrimitive.Description
            data-slot="sheet-description"
            className={cn('tp:text-sm tp:text-muted-foreground', className)}
            {...props}
        />
    )
}

export {
    Sheet,
    SheetTrigger,
    SheetClose,
    SheetContent,
    SheetHeader,
    SheetFooter,
    SheetTitle,
    SheetDescription,
}
