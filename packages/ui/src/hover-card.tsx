'use client'

import { PreviewCard as PreviewCardPrimitive } from '@base-ui/react/preview-card'
import { cn } from 'cn'

function HoverCard({ ...props }: PreviewCardPrimitive.Root.Props) {
    return <PreviewCardPrimitive.Root data-slot="hover-card" {...props} />
}

function HoverCardTrigger({ ...props }: PreviewCardPrimitive.Trigger.Props) {
    return (
        <PreviewCardPrimitive.Trigger
            data-slot="hover-card-trigger"
            {...props}
        />
    )
}

function HoverCardContent({
    className,
    side = 'bottom',
    sideOffset = 4,
    align = 'center',
    alignOffset = 4,
    ...props
}: PreviewCardPrimitive.Popup.Props &
    Pick<
        PreviewCardPrimitive.Positioner.Props,
        'align' | 'alignOffset' | 'side' | 'sideOffset'
    >) {
    return (
        <PreviewCardPrimitive.Portal data-slot="hover-card-portal">
            <PreviewCardPrimitive.Positioner
                align={align}
                alignOffset={alignOffset}
                side={side}
                sideOffset={sideOffset}
                className="tp:isolate tp:z-50"
            >
                <PreviewCardPrimitive.Popup
                    data-slot="hover-card-content"
                    className={cn(
                        'tp:z-50 tp:w-64 tp:origin-(--transform-origin) tp:rounded-lg tp:bg-popover tp:p-2.5 tp:text-sm tp:text-popover-foreground tp:shadow-md tp:ring-1 tp:ring-foreground/10 tp:outline-hidden tp:duration-100 tp:data-[side=bottom]:slide-in-from-top-2 tp:data-[side=inline-end]:slide-in-from-left-2 tp:data-[side=inline-start]:slide-in-from-right-2 tp:data-[side=left]:slide-in-from-right-2 tp:data-[side=right]:slide-in-from-left-2 tp:data-[side=top]:slide-in-from-bottom-2 tp:data-open:animate-in tp:data-open:fade-in-0 tp:data-open:zoom-in-95 tp:data-closed:animate-out tp:data-closed:fade-out-0 tp:data-closed:zoom-out-95',
                        className,
                    )}
                    {...props}
                />
            </PreviewCardPrimitive.Positioner>
        </PreviewCardPrimitive.Portal>
    )
}

export { HoverCard, HoverCardTrigger, HoverCardContent }
