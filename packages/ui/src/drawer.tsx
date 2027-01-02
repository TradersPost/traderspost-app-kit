'use client'

import * as React from 'react'
import { Drawer as DrawerPrimitive } from '@base-ui/react/drawer'
import { cn } from 'cn'

type DrawerContextProps = {
    hasSnapPoints: boolean
    modal: DrawerPrimitive.Root.Props['modal']
    showSwipeHandle: boolean
    swipeDirection: NonNullable<DrawerPrimitive.Root.Props['swipeDirection']>
}

const DrawerContext = React.createContext<DrawerContextProps | null>(null)

function useDrawer() {
    const context = React.useContext(DrawerContext)

    if (!context) {
        throw new Error('useDrawer must be used within a Drawer.')
    }

    return context
}

function Drawer({
    modal = true,
    showSwipeHandle = false,
    snapPoints,
    swipeDirection = 'down',
    ...props
}: DrawerPrimitive.Root.Props & {
    showSwipeHandle?: boolean
}) {
    const hasSnapPoints = snapPoints != null && snapPoints.length > 0
    const contextValue = React.useMemo(
        () => ({ hasSnapPoints, modal, showSwipeHandle, swipeDirection }),
        [hasSnapPoints, modal, showSwipeHandle, swipeDirection],
    )

    return (
        <DrawerContext.Provider value={contextValue}>
            <DrawerPrimitive.Root
                data-slot="drawer"
                modal={modal}
                snapPoints={snapPoints}
                swipeDirection={swipeDirection}
                {...props}
            />
        </DrawerContext.Provider>
    )
}

function DrawerTrigger({ ...props }: DrawerPrimitive.Trigger.Props) {
    return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />
}

function DrawerPortal({ ...props }: DrawerPrimitive.Portal.Props) {
    return <DrawerPrimitive.Portal data-slot="drawer-portal" {...props} />
}

function DrawerClose({ ...props }: DrawerPrimitive.Close.Props) {
    return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />
}

function DrawerOverlay({
    className,
    ...props
}: DrawerPrimitive.Backdrop.Props) {
    return (
        <DrawerPrimitive.Backdrop
            data-slot="drawer-overlay"
            className={cn(
                'tp:fixed tp:inset-0 tp:z-50 tp:min-h-dvh tp:bg-black/10 tp:opacity-[max(var(--drawer-overlay-min-opacity,0),calc(1-var(--drawer-swipe-progress)))] tp:transition-opacity tp:duration-450 tp:ease-[cubic-bezier(0.32,0.72,0,1)] tp:select-none tp:data-ending-style:pointer-events-none tp:data-ending-style:opacity-0 tp:data-ending-style:duration-[calc(var(--drawer-swipe-strength)*400ms)] tp:data-snap-points:[--drawer-overlay-min-opacity:0.5] tp:data-starting-style:opacity-0 tp:data-swiping:duration-0 tp:supports-backdrop-filter:backdrop-blur-xs tp:supports-[-webkit-touch-callout:none]:absolute',
                className,
            )}
            {...props}
        />
    )
}

function DrawerSwipeHandle({
    className,
    ...props
}: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="drawer-swipe-handle"
            aria-hidden="true"
            className={cn(
                'tp:relative tp:z-10 tp:flex tp:shrink-0 tp:cursor-grab tp:transition-opacity tp:duration-200 tp:group-data-nested-drawer-open/drawer-popup:opacity-0 tp:group-data-nested-drawer-swiping/drawer-popup:opacity-100 tp:group-data-[swipe-axis=x]/drawer-popup:h-full tp:group-data-[swipe-axis=x]/drawer-popup:w-3 tp:group-data-[swipe-axis=x]/drawer-popup:items-center tp:group-data-[swipe-axis=y]/drawer-popup:h-3 tp:group-data-[swipe-axis=y]/drawer-popup:w-full tp:group-data-[swipe-axis=y]/drawer-popup:justify-center tp:group-data-[swipe-direction=down]/drawer-popup:items-end tp:group-data-[swipe-direction=left]/drawer-popup:order-last tp:group-data-[swipe-direction=left]/drawer-popup:justify-start tp:group-data-[swipe-direction=right]/drawer-popup:justify-end tp:group-data-[swipe-direction=up]/drawer-popup:order-last tp:group-data-[swipe-direction=up]/drawer-popup:items-start tp:after:block tp:after:shrink-0 tp:after:rounded-full tp:after:bg-muted tp:group-data-[swipe-axis=x]/drawer-popup:after:h-24 tp:group-data-[swipe-axis=x]/drawer-popup:after:w-1 tp:group-data-[swipe-axis=y]/drawer-popup:after:h-1 tp:group-data-[swipe-axis=y]/drawer-popup:after:w-24 tp:active:cursor-grabbing',
                className,
            )}
            {...props}
        />
    )
}

function DrawerContent({
    className,
    children,
    ...props
}: DrawerPrimitive.Popup.Props) {
    const { hasSnapPoints, modal, showSwipeHandle, swipeDirection } =
        useDrawer()
    const swipeAxis =
        swipeDirection === 'down' || swipeDirection === 'up' ? 'y' : 'x'

    return (
        <DrawerPortal data-slot="drawer-portal">
            {modal === true && (
                <DrawerOverlay
                    data-snap-points={hasSnapPoints ? '' : undefined}
                />
            )}
            <DrawerPrimitive.Viewport
                data-slot="drawer-viewport"
                data-modal={modal}
                className="tp:pointer-events-none tp:fixed tp:inset-0 tp:z-50 tp:select-none tp:data-[modal=true]:pointer-events-auto"
            >
                <DrawerPrimitive.Popup
                    data-slot="drawer-popup"
                    data-swipe-axis={swipeAxis}
                    data-snap-points={hasSnapPoints ? '' : undefined}
                    className={cn(
                        // Base.
                        'tp:group/drawer-popup tp:pointer-events-auto tp:fixed tp:z-50 tp:m-(--drawer-inset,0px) tp:flex tp:h-(--drawer-content-height) tp:max-h-(--drawer-content-max-height,none) tp:min-h-0 tp:w-(--drawer-content-width,auto) tp:transform-[translate3d(var(--translate-x,0px),var(--translate-y,0px),0)_scale(var(--stack-scale))] tp:flex-col tp:bg-popover tp:text-sm tp:text-popover-foreground tp:transition-[transform,height,opacity,filter] tp:duration-450 tp:ease-[cubic-bezier(0.22,1,0.36,1)] tp:will-change-transform tp:outline-none tp:select-none tp:[interpolate-size:allow-keywords] tp:data-[swipe-direction=down]:rounded-t-xl tp:data-[swipe-direction=down]:border-t tp:data-[swipe-direction=left]:rounded-r-xl tp:data-[swipe-direction=left]:border-r tp:data-[swipe-direction=right]:rounded-l-xl tp:data-[swipe-direction=right]:border-l tp:data-[swipe-direction=up]:rounded-b-xl tp:data-[swipe-direction=up]:border-b',
                        // Nested.
                        'tp:data-nested-drawer-open:overflow-hidden tp:data-nested-drawer-open:brightness-95',
                        // Bleed.
                        'tp:after:pointer-events-none tp:after:absolute tp:after:bg-(--drawer-bleed-background,var(--color-popover)) tp:data-[swipe-axis=x]:after:inset-y-0 tp:data-[swipe-axis=x]:after:w-(--bleed) tp:data-[swipe-axis=y]:after:inset-x-0 tp:data-[swipe-axis=y]:after:h-(--bleed) tp:data-[swipe-direction=down]:after:top-full tp:data-[swipe-direction=left]:after:right-full tp:data-[swipe-direction=right]:after:left-full tp:data-[swipe-direction=up]:after:bottom-full',
                        // Sizing.
                        'tp:[--drawer-content-height:var(--drawer-height,auto)] tp:data-[swipe-axis=x]:[--drawer-content-width:75%] tp:data-[swipe-axis=y]:[--drawer-content-max-height:calc(100dvh-6rem)] tp:data-[swipe-axis=y]:data-snap-points:[--drawer-content-height:100dvh] tp:data-[swipe-axis=x]:sm:[--drawer-content-width:24rem]',
                        // Stack.
                        'tp:[--bleed:3rem] tp:[--peek:1rem] tp:[--stack-height:var(--drawer-frontmost-height,var(--drawer-height,0px))] tp:[--stack-peek-offset:max(0px,calc((var(--nested-drawers)-var(--stack-progress))*var(--peek)))] tp:[--stack-progress:clamp(0,var(--drawer-swipe-progress),1)] tp:[--stack-scale-base:max(0,calc(1-(var(--nested-drawers)*var(--stack-step))))] tp:[--stack-scale:clamp(0,calc(var(--stack-scale-base)+(var(--stack-step)*var(--stack-progress))),1)] tp:[--stack-shrink:calc(1-var(--stack-scale))] tp:[--stack-step:0.05]',
                        // Transitions.
                        'tp:data-ending-style:transform-(--closed-transform) tp:data-ending-style:opacity-[0.9999] tp:data-ending-style:duration-[calc(var(--drawer-swipe-strength)*400ms)] tp:data-nested-drawer-swiping:duration-0 tp:data-ending-style:data-nested-drawer-swiping:duration-[calc(var(--drawer-swipe-strength)*400ms)] tp:data-starting-style:transform-(--closed-transform) tp:data-swiping:duration-0 tp:data-ending-style:data-swiping:duration-[calc(var(--drawer-swipe-strength)*400ms)]',
                        // Axis: y.
                        'tp:data-[swipe-axis=y]:inset-x-0 tp:data-[swipe-axis=y]:data-nested-drawer-open:h-(--stack-height)',
                        // Axis: x.
                        'tp:data-[swipe-axis=x]:inset-y-0 tp:data-[swipe-axis=x]:flex-row',
                        // Direction: down.
                        'tp:data-[swipe-direction=down]:bottom-0 tp:data-[swipe-direction=down]:origin-bottom tp:data-[swipe-direction=down]:[--closed-transform:translate3d(0,calc(100%+var(--drawer-inset,0px)+2px),0)] tp:data-[swipe-direction=down]:[--translate-y:calc(var(--drawer-snap-point-offset,0px)+var(--drawer-swipe-movement-y)-var(--stack-peek-offset)-(var(--stack-shrink)*var(--stack-height)))]',
                        // Direction: up.
                        'tp:data-[swipe-direction=up]:top-0 tp:data-[swipe-direction=up]:origin-top tp:data-[swipe-direction=up]:[--closed-transform:translate3d(0,calc(-100%-var(--drawer-inset,0px)-2px),0)] tp:data-[swipe-direction=up]:[--translate-y:calc(var(--drawer-snap-point-offset,0px)+var(--drawer-swipe-movement-y)+var(--stack-peek-offset)+(var(--stack-shrink)*var(--stack-height)))]',
                        // Direction: left.
                        'tp:data-[swipe-direction=left]:left-0 tp:data-[swipe-direction=left]:origin-left tp:data-[swipe-direction=left]:[--closed-transform:translate3d(calc(-100%-var(--drawer-inset,0px)-2px),0,0)] tp:data-[swipe-direction=left]:[--translate-x:calc(var(--drawer-swipe-movement-x)+var(--stack-peek-offset)+(var(--stack-shrink)*100%))]',
                        // Direction: right.
                        'tp:data-[swipe-direction=right]:right-0 tp:data-[swipe-direction=right]:origin-right tp:data-[swipe-direction=right]:[--closed-transform:translate3d(calc(100%+var(--drawer-inset,0px)+2px),0,0)] tp:data-[swipe-direction=right]:[--translate-x:calc(var(--drawer-swipe-movement-x)-var(--stack-peek-offset)-(var(--stack-shrink)*100%))]',
                        className,
                    )}
                    {...props}
                >
                    {showSwipeHandle && <DrawerSwipeHandle />}
                    <DrawerPrimitive.Content
                        data-slot="drawer-content"
                        className={cn(
                            'tp:flex tp:min-h-0 tp:flex-1 tp:flex-col tp:overflow-hidden tp:overscroll-contain tp:rounded-[inherit] tp:transition-opacity tp:duration-300 tp:ease-[cubic-bezier(0.45,1.005,0,1.005)] tp:select-text tp:group-data-nested-drawer-open/drawer-popup:opacity-0 tp:group-data-nested-drawer-swiping/drawer-popup:opacity-100 tp:group-data-swiping/drawer-popup:select-none',
                        )}
                    >
                        {children}
                    </DrawerPrimitive.Content>
                </DrawerPrimitive.Popup>
            </DrawerPrimitive.Viewport>
        </DrawerPortal>
    )
}

function DrawerHeader({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="drawer-header"
            className={cn(
                'tp:flex tp:shrink-0 tp:flex-col tp:gap-0.5 tp:p-4 tp:pb-0 tp:group-data-[swipe-axis=y]/drawer-popup:text-center tp:md:gap-0.5 tp:md:text-left',
                className,
            )}
            {...props}
        />
    )
}

function DrawerFooter({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="drawer-footer"
            className={cn(
                'tp:mt-auto tp:flex tp:shrink-0 tp:flex-col tp:gap-2 tp:p-4 tp:pt-0',
                className,
            )}
            {...props}
        />
    )
}

function DrawerTitle({ className, ...props }: DrawerPrimitive.Title.Props) {
    return (
        <DrawerPrimitive.Title
            data-slot="drawer-title"
            className={cn(
                'tp: tp:text-base tp:font-medium tp:text-foreground',
                className,
            )}
            {...props}
        />
    )
}

function DrawerDescription({
    className,
    ...props
}: DrawerPrimitive.Description.Props) {
    return (
        <DrawerPrimitive.Description
            data-slot="drawer-description"
            className={cn(
                'tp:text-sm tp:text-balance tp:text-muted-foreground',
                className,
            )}
            {...props}
        />
    )
}

export {
    Drawer,
    DrawerPortal,
    DrawerOverlay,
    DrawerSwipeHandle,
    DrawerTrigger,
    DrawerClose,
    DrawerContent,
    DrawerHeader,
    DrawerFooter,
    DrawerTitle,
    DrawerDescription,
}
