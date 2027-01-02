'use client'

import { Tooltip as TooltipPrimitive } from '@base-ui/react/tooltip'
import { cn } from 'cn'

function TooltipProvider({
    delay = 0,
    ...props
}: TooltipPrimitive.Provider.Props) {
    return (
        <TooltipPrimitive.Provider
            data-slot="tooltip-provider"
            delay={delay}
            {...props}
        />
    )
}

function Tooltip({ ...props }: TooltipPrimitive.Root.Props) {
    return <TooltipPrimitive.Root data-slot="tooltip" {...props} />
}

function TooltipTrigger({ ...props }: TooltipPrimitive.Trigger.Props) {
    return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />
}

function TooltipContent({
    className,
    side = 'top',
    sideOffset = 4,
    align = 'center',
    alignOffset = 0,
    children,
    ...props
}: TooltipPrimitive.Popup.Props &
    Pick<
        TooltipPrimitive.Positioner.Props,
        'align' | 'alignOffset' | 'side' | 'sideOffset'
    >) {
    return (
        <TooltipPrimitive.Portal>
            <TooltipPrimitive.Positioner
                align={align}
                alignOffset={alignOffset}
                side={side}
                sideOffset={sideOffset}
                className="tp:isolate tp:z-50"
            >
                <TooltipPrimitive.Popup
                    data-slot="tooltip-content"
                    className={cn(
                        'tp:z-50 tp:inline-flex tp:w-fit tp:max-w-xs tp:origin-(--transform-origin) tp:items-center tp:gap-1.5 tp:rounded-md tp:bg-foreground tp:px-3 tp:py-1.5 tp:text-xs tp:text-background tp:has-data-[slot=kbd]:pr-1.5 tp:data-[side=bottom]:slide-in-from-top-2 tp:data-[side=inline-end]:slide-in-from-left-2 tp:data-[side=inline-start]:slide-in-from-right-2 tp:data-[side=left]:slide-in-from-right-2 tp:data-[side=right]:slide-in-from-left-2 tp:data-[side=top]:slide-in-from-bottom-2 tp:**:data-[slot=kbd]:relative tp:**:data-[slot=kbd]:isolate tp:**:data-[slot=kbd]:z-50 tp:**:data-[slot=kbd]:rounded-sm tp:data-[state=delayed-open]:animate-in tp:data-[state=delayed-open]:fade-in-0 tp:data-[state=delayed-open]:zoom-in-95 tp:data-open:animate-in tp:data-open:fade-in-0 tp:data-open:zoom-in-95 tp:data-closed:animate-out tp:data-closed:fade-out-0 tp:data-closed:zoom-out-95',
                        className,
                    )}
                    {...props}
                >
                    {children}
                    <TooltipPrimitive.Arrow className="tp:z-50 tp:size-2.5 tp:translate-y-[calc(-50%-2px)] tp:rotate-45 tp:rounded-[2px] tp:bg-foreground tp:fill-foreground tp:data-[side=bottom]:top-1 tp:data-[side=inline-end]:top-1/2! tp:data-[side=inline-end]:-left-1 tp:data-[side=inline-end]:-translate-y-1/2 tp:data-[side=inline-start]:top-1/2! tp:data-[side=inline-start]:-right-1 tp:data-[side=inline-start]:-translate-y-1/2 tp:data-[side=left]:top-1/2! tp:data-[side=left]:-right-1 tp:data-[side=left]:-translate-y-1/2 tp:data-[side=right]:top-1/2! tp:data-[side=right]:-left-1 tp:data-[side=right]:-translate-y-1/2 tp:data-[side=top]:-bottom-2.5" />
                </TooltipPrimitive.Popup>
            </TooltipPrimitive.Positioner>
        </TooltipPrimitive.Portal>
    )
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider }
