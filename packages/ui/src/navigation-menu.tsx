import { NavigationMenu as NavigationMenuPrimitive } from '@base-ui/react/navigation-menu'
import { cva } from 'class-variance-authority'
import { cn } from 'cn'
import { ChevronDownIcon } from 'lucide-react'

function NavigationMenu({
    align = 'start',
    className,
    children,
    ...props
}: NavigationMenuPrimitive.Root.Props &
    Pick<NavigationMenuPrimitive.Positioner.Props, 'align'>) {
    return (
        <NavigationMenuPrimitive.Root
            data-slot="navigation-menu"
            className={cn(
                'tp:group/navigation-menu tp:relative tp:flex tp:max-w-max tp:flex-1 tp:items-center tp:justify-center',
                className,
            )}
            {...props}
        >
            {children}
            <NavigationMenuPositioner align={align} />
        </NavigationMenuPrimitive.Root>
    )
}

function NavigationMenuList({
    className,
    ...props
}: React.ComponentPropsWithRef<typeof NavigationMenuPrimitive.List>) {
    return (
        <NavigationMenuPrimitive.List
            data-slot="navigation-menu-list"
            className={cn(
                'tp:group tp:flex tp:flex-1 tp:list-none tp:items-center tp:justify-center tp:gap-0',
                className,
            )}
            {...props}
        />
    )
}

function NavigationMenuItem({
    className,
    ...props
}: React.ComponentPropsWithRef<typeof NavigationMenuPrimitive.Item>) {
    return (
        <NavigationMenuPrimitive.Item
            data-slot="navigation-menu-item"
            className={cn('tp:relative', className)}
            {...props}
        />
    )
}

const navigationMenuTriggerStyle = cva(
    'tp:group/navigation-menu-trigger tp:inline-flex tp:h-9 tp:w-max tp:items-center tp:justify-center tp:rounded-lg tp:px-2.5 tp:py-1.5 tp:text-sm tp:font-medium tp:transition-all tp:outline-none tp:hover:bg-muted tp:focus:bg-muted tp:focus-visible:ring-3 tp:focus-visible:ring-ring/50 tp:focus-visible:outline-1 tp:disabled:pointer-events-none tp:disabled:opacity-50 tp:data-popup-open:bg-muted/50 tp:data-popup-open:hover:bg-muted tp:data-open:bg-muted/50 tp:data-open:hover:bg-muted tp:data-open:focus:bg-muted',
)

function NavigationMenuTrigger({
    className,
    children,
    ...props
}: NavigationMenuPrimitive.Trigger.Props) {
    return (
        <NavigationMenuPrimitive.Trigger
            data-slot="navigation-menu-trigger"
            className={cn(navigationMenuTriggerStyle(), 'tp:group', className)}
            {...props}
        >
            {children}{' '}
            <ChevronDownIcon
                className="tp:relative tp:top-px tp:ml-1 tp:size-3 tp:transition tp:duration-300 tp:group-data-popup-open/navigation-menu-trigger:rotate-180 tp:group-data-open/navigation-menu-trigger:rotate-180"
                aria-hidden="true"
            />
        </NavigationMenuPrimitive.Trigger>
    )
}

function NavigationMenuContent({
    className,
    ...props
}: NavigationMenuPrimitive.Content.Props) {
    return (
        <NavigationMenuPrimitive.Content
            data-slot="navigation-menu-content"
            className={cn(
                'tp:data-ending-style:data-activation-direction=left:translate-x-[50%] tp:data-ending-style:data-activation-direction=right:translate-x-[-50%] tp:data-starting-style:data-activation-direction=left:translate-x-[-50%] tp:data-starting-style:data-activation-direction=right:translate-x-[50%] tp:h-full tp:w-auto tp:p-1 tp:transition-[opacity,transform,translate] tp:duration-[0.35s] tp:ease-[cubic-bezier(0.22,1,0.36,1)] tp:group-data-[viewport=false]/navigation-menu:rounded-lg tp:group-data-[viewport=false]/navigation-menu:bg-popover tp:group-data-[viewport=false]/navigation-menu:text-popover-foreground tp:group-data-[viewport=false]/navigation-menu:shadow tp:group-data-[viewport=false]/navigation-menu:ring-1 tp:group-data-[viewport=false]/navigation-menu:ring-foreground/10 tp:group-data-[viewport=false]/navigation-menu:duration-300 tp:data-ending-style:opacity-0 tp:data-starting-style:opacity-0 tp:data-[motion=from-end]:slide-in-from-right-52 tp:data-[motion=from-start]:slide-in-from-left-52 tp:data-[motion=to-end]:slide-out-to-right-52 tp:data-[motion=to-start]:slide-out-to-left-52 tp:data-[motion^=from-]:animate-in tp:data-[motion^=from-]:fade-in tp:data-[motion^=to-]:animate-out tp:data-[motion^=to-]:fade-out tp:**:data-[slot=navigation-menu-link]:focus:ring-0 tp:**:data-[slot=navigation-menu-link]:focus:outline-none tp:group-data-[viewport=false]/navigation-menu:data-open:animate-in tp:group-data-[viewport=false]/navigation-menu:data-open:fade-in-0 tp:group-data-[viewport=false]/navigation-menu:data-open:zoom-in-95 tp:group-data-[viewport=false]/navigation-menu:data-closed:animate-out tp:group-data-[viewport=false]/navigation-menu:data-closed:fade-out-0 tp:group-data-[viewport=false]/navigation-menu:data-closed:zoom-out-95',
                className,
            )}
            {...props}
        />
    )
}

function NavigationMenuPositioner({
    className,
    side = 'bottom',
    sideOffset = 8,
    align = 'start',
    alignOffset = 0,
    ...props
}: NavigationMenuPrimitive.Positioner.Props) {
    return (
        <NavigationMenuPrimitive.Portal>
            <NavigationMenuPrimitive.Positioner
                side={side}
                sideOffset={sideOffset}
                align={align}
                alignOffset={alignOffset}
                className={cn(
                    'tp:isolate tp:z-50 tp:h-(--positioner-height) tp:w-(--positioner-width) tp:max-w-(--available-width) tp:transition-[top,left,right,bottom] tp:duration-[0.35s] tp:ease-[cubic-bezier(0.22,1,0.36,1)] tp:data-instant:transition-none tp:data-[side=bottom]:before:top-[-10px] tp:data-[side=bottom]:before:right-0 tp:data-[side=bottom]:before:left-0',
                    className,
                )}
                {...props}
            >
                <NavigationMenuPrimitive.Popup className="tp:data-[ending-style]:easing-[ease] tp:xs:w-(--popup-width) tp:relative tp:h-(--popup-height) tp:w-(--popup-width) tp:origin-(--transform-origin) tp:rounded-lg tp:bg-popover tp:text-popover-foreground tp:shadow tp:ring-1 tp:ring-foreground/10 tp:transition-[opacity,transform,width,height,scale,translate] tp:duration-[0.35s] tp:ease-[cubic-bezier(0.22,1,0.36,1)] tp:outline-none tp:data-ending-style:scale-90 tp:data-ending-style:opacity-0 tp:data-ending-style:duration-150 tp:data-starting-style:scale-90 tp:data-starting-style:opacity-0">
                    <NavigationMenuPrimitive.Viewport className="tp:relative tp:size-full tp:overflow-hidden" />
                </NavigationMenuPrimitive.Popup>
            </NavigationMenuPrimitive.Positioner>
        </NavigationMenuPrimitive.Portal>
    )
}

function NavigationMenuLink({
    className,
    ...props
}: NavigationMenuPrimitive.Link.Props) {
    return (
        <NavigationMenuPrimitive.Link
            data-slot="navigation-menu-link"
            className={cn(
                'tp:flex tp:items-center tp:gap-2 tp:rounded-lg tp:p-2 tp:text-sm tp:transition-all tp:outline-none tp:hover:bg-muted tp:focus:bg-muted tp:focus-visible:ring-3 tp:focus-visible:ring-ring/50 tp:focus-visible:outline-1 tp:in-data-[slot=navigation-menu-content]:rounded-md tp:data-active:bg-muted/50 tp:data-active:hover:bg-muted tp:data-active:focus:bg-muted tp:[&_svg:not([class*=size-])]:size-4',
                className,
            )}
            {...props}
        />
    )
}

function NavigationMenuIndicator({
    className,
    ...props
}: React.ComponentPropsWithRef<typeof NavigationMenuPrimitive.Icon>) {
    return (
        <NavigationMenuPrimitive.Icon
            data-slot="navigation-menu-indicator"
            className={cn(
                'tp:top-full tp:z-1 tp:flex tp:h-1.5 tp:items-end tp:justify-center tp:overflow-hidden tp:data-[state=hidden]:animate-out tp:data-[state=hidden]:fade-out tp:data-[state=visible]:animate-in tp:data-[state=visible]:fade-in',
                className,
            )}
            {...props}
        >
            <div className="tp:relative tp:top-[60%] tp:h-2 tp:w-2 tp:rotate-45 tp:rounded-tl-sm tp:bg-border tp:shadow-md" />
        </NavigationMenuPrimitive.Icon>
    )
}

export {
    NavigationMenu,
    NavigationMenuContent,
    NavigationMenuIndicator,
    NavigationMenuItem,
    NavigationMenuLink,
    NavigationMenuList,
    NavigationMenuTrigger,
    navigationMenuTriggerStyle,
    NavigationMenuPositioner,
}
