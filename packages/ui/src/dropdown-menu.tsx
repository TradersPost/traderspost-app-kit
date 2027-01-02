import * as React from 'react'
import { Menu as MenuPrimitive } from '@base-ui/react/menu'
import { cn } from 'cn'
import { ChevronRightIcon, CheckIcon } from 'lucide-react'

function DropdownMenu({ ...props }: MenuPrimitive.Root.Props) {
    return <MenuPrimitive.Root data-slot="dropdown-menu" {...props} />
}

function DropdownMenuPortal({ ...props }: MenuPrimitive.Portal.Props) {
    return <MenuPrimitive.Portal data-slot="dropdown-menu-portal" {...props} />
}

function DropdownMenuTrigger({ ...props }: MenuPrimitive.Trigger.Props) {
    return (
        <MenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />
    )
}

function DropdownMenuContent({
    align = 'start',
    alignOffset = 0,
    side = 'bottom',
    sideOffset = 4,
    className,
    ...props
}: MenuPrimitive.Popup.Props &
    Pick<
        MenuPrimitive.Positioner.Props,
        'align' | 'alignOffset' | 'side' | 'sideOffset'
    >) {
    return (
        <MenuPrimitive.Portal>
            <MenuPrimitive.Positioner
                className="tp:isolate tp:z-50 tp:outline-none"
                align={align}
                alignOffset={alignOffset}
                side={side}
                sideOffset={sideOffset}
            >
                <MenuPrimitive.Popup
                    data-slot="dropdown-menu-content"
                    className={cn(
                        'tp: tp: tp:z-50 tp:max-h-(--available-height) tp:w-(--anchor-width) tp:min-w-32 tp:origin-(--transform-origin) tp:overflow-x-hidden tp:overflow-y-auto tp:rounded-lg tp:bg-popover tp:p-1 tp:text-popover-foreground tp:shadow-md tp:ring-1 tp:ring-foreground/10 tp:duration-100 tp:outline-none tp:data-[side=bottom]:slide-in-from-top-2 tp:data-[side=inline-end]:slide-in-from-left-2 tp:data-[side=inline-start]:slide-in-from-right-2 tp:data-[side=left]:slide-in-from-right-2 tp:data-[side=right]:slide-in-from-left-2 tp:data-[side=top]:slide-in-from-bottom-2 tp:data-open:animate-in tp:data-open:fade-in-0 tp:data-open:zoom-in-95 tp:data-closed:animate-out tp:data-closed:overflow-hidden tp:data-closed:fade-out-0 tp:data-closed:zoom-out-95',
                        className,
                    )}
                    {...props}
                />
            </MenuPrimitive.Positioner>
        </MenuPrimitive.Portal>
    )
}

function DropdownMenuGroup({ ...props }: MenuPrimitive.Group.Props) {
    return <MenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />
}

function DropdownMenuLabel({
    className,
    inset,
    ...props
}: MenuPrimitive.GroupLabel.Props & {
    inset?: boolean
}) {
    return (
        <MenuPrimitive.GroupLabel
            data-slot="dropdown-menu-label"
            data-inset={inset}
            className={cn(
                'tp:px-1.5 tp:py-1 tp:text-xs tp:font-medium tp:text-muted-foreground tp:data-inset:pl-7',
                className,
            )}
            {...props}
        />
    )
}

function DropdownMenuItem({
    className,
    inset,
    variant = 'default',
    ...props
}: MenuPrimitive.Item.Props & {
    inset?: boolean
    variant?: 'default' | 'destructive'
}) {
    return (
        <MenuPrimitive.Item
            data-slot="dropdown-menu-item"
            data-inset={inset}
            data-variant={variant}
            className={cn(
                'tp:group/dropdown-menu-item tp:relative tp:flex tp:cursor-default tp:items-center tp:gap-1.5 tp:rounded-md tp:px-1.5 tp:py-1 tp:text-sm tp:outline-hidden tp:select-none tp:focus:bg-accent tp:focus:text-accent-foreground tp:not-data-[variant=destructive]:focus:**:text-accent-foreground tp:data-inset:pl-7 tp:data-[variant=destructive]:text-destructive tp:data-[variant=destructive]:focus:bg-destructive/10 tp:data-[variant=destructive]:focus:text-destructive tp:dark:data-[variant=destructive]:focus:bg-destructive/20 tp:data-disabled:pointer-events-none tp:data-disabled:opacity-50 tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0 tp:[&_svg:not([class*=size-])]:size-4 tp:data-[variant=destructive]:*:[svg]:text-destructive',
                className,
            )}
            {...props}
        />
    )
}

function DropdownMenuSub({ ...props }: MenuPrimitive.SubmenuRoot.Props) {
    return (
        <MenuPrimitive.SubmenuRoot data-slot="dropdown-menu-sub" {...props} />
    )
}

function DropdownMenuSubTrigger({
    className,
    inset,
    children,
    ...props
}: MenuPrimitive.SubmenuTrigger.Props & {
    inset?: boolean
}) {
    return (
        <MenuPrimitive.SubmenuTrigger
            data-slot="dropdown-menu-sub-trigger"
            data-inset={inset}
            className={cn(
                'tp:flex tp:cursor-default tp:items-center tp:gap-1.5 tp:rounded-md tp:px-1.5 tp:py-1 tp:text-sm tp:outline-hidden tp:select-none tp:focus:bg-accent tp:focus:text-accent-foreground tp:not-data-[variant=destructive]:focus:**:text-accent-foreground tp:data-inset:pl-7 tp:data-popup-open:bg-accent tp:data-popup-open:text-accent-foreground tp:data-open:bg-accent tp:data-open:text-accent-foreground tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0 tp:[&_svg:not([class*=size-])]:size-4',
                className,
            )}
            {...props}
        >
            {children}
            <ChevronRightIcon className="tp:ml-auto" />
        </MenuPrimitive.SubmenuTrigger>
    )
}

function DropdownMenuSubContent({
    align = 'start',
    alignOffset = -3,
    side = 'right',
    sideOffset = 0,
    className,
    ...props
}: React.ComponentProps<typeof DropdownMenuContent>) {
    return (
        <DropdownMenuContent
            data-slot="dropdown-menu-sub-content"
            className={cn(
                'tp: tp: tp:w-auto tp:min-w-[96px] tp:rounded-lg tp:bg-popover tp:p-1 tp:text-popover-foreground tp:shadow-lg tp:ring-1 tp:ring-foreground/10 tp:duration-100 tp:data-[side=bottom]:slide-in-from-top-2 tp:data-[side=left]:slide-in-from-right-2 tp:data-[side=right]:slide-in-from-left-2 tp:data-[side=top]:slide-in-from-bottom-2 tp:data-open:animate-in tp:data-open:fade-in-0 tp:data-open:zoom-in-95 tp:data-closed:animate-out tp:data-closed:fade-out-0 tp:data-closed:zoom-out-95',
                className,
            )}
            align={align}
            alignOffset={alignOffset}
            side={side}
            sideOffset={sideOffset}
            {...props}
        />
    )
}

function DropdownMenuCheckboxItem({
    className,
    children,
    checked,
    inset,
    ...props
}: MenuPrimitive.CheckboxItem.Props & {
    inset?: boolean
}) {
    return (
        <MenuPrimitive.CheckboxItem
            data-slot="dropdown-menu-checkbox-item"
            data-inset={inset}
            className={cn(
                'tp:relative tp:flex tp:cursor-default tp:items-center tp:gap-1.5 tp:rounded-md tp:py-1 tp:pr-8 tp:pl-1.5 tp:text-sm tp:outline-hidden tp:select-none tp:focus:bg-accent tp:focus:text-accent-foreground tp:focus:**:text-accent-foreground tp:data-inset:pl-7 tp:data-disabled:pointer-events-none tp:data-disabled:opacity-50 tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0 tp:[&_svg:not([class*=size-])]:size-4',
                className,
            )}
            checked={checked}
            {...props}
        >
            <span
                className="tp:pointer-events-none tp:absolute tp:right-2 tp:flex tp:items-center tp:justify-center"
                data-slot="dropdown-menu-checkbox-item-indicator"
            >
                <MenuPrimitive.CheckboxItemIndicator>
                    <CheckIcon />
                </MenuPrimitive.CheckboxItemIndicator>
            </span>
            {children}
        </MenuPrimitive.CheckboxItem>
    )
}

function DropdownMenuRadioGroup({ ...props }: MenuPrimitive.RadioGroup.Props) {
    return (
        <MenuPrimitive.RadioGroup
            data-slot="dropdown-menu-radio-group"
            {...props}
        />
    )
}

function DropdownMenuRadioItem({
    className,
    children,
    inset,
    ...props
}: MenuPrimitive.RadioItem.Props & {
    inset?: boolean
}) {
    return (
        <MenuPrimitive.RadioItem
            data-slot="dropdown-menu-radio-item"
            data-inset={inset}
            className={cn(
                'tp:relative tp:flex tp:cursor-default tp:items-center tp:gap-1.5 tp:rounded-md tp:py-1 tp:pr-8 tp:pl-1.5 tp:text-sm tp:outline-hidden tp:select-none tp:focus:bg-accent tp:focus:text-accent-foreground tp:focus:**:text-accent-foreground tp:data-inset:pl-7 tp:data-disabled:pointer-events-none tp:data-disabled:opacity-50 tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0 tp:[&_svg:not([class*=size-])]:size-4',
                className,
            )}
            {...props}
        >
            <span
                className="tp:pointer-events-none tp:absolute tp:right-2 tp:flex tp:items-center tp:justify-center"
                data-slot="dropdown-menu-radio-item-indicator"
            >
                <MenuPrimitive.RadioItemIndicator>
                    <CheckIcon />
                </MenuPrimitive.RadioItemIndicator>
            </span>
            {children}
        </MenuPrimitive.RadioItem>
    )
}

function DropdownMenuSeparator({
    className,
    ...props
}: MenuPrimitive.Separator.Props) {
    return (
        <MenuPrimitive.Separator
            data-slot="dropdown-menu-separator"
            className={cn('tp:-mx-1 tp:my-1 tp:h-px tp:bg-border', className)}
            {...props}
        />
    )
}

function DropdownMenuShortcut({
    className,
    ...props
}: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="dropdown-menu-shortcut"
            className={cn(
                'tp:ml-auto tp:text-xs tp:tracking-widest tp:text-muted-foreground tp:group-focus/dropdown-menu-item:text-accent-foreground',
                className,
            )}
            {...props}
        />
    )
}

export {
    DropdownMenu,
    DropdownMenuPortal,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuItem,
    DropdownMenuCheckboxItem,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuShortcut,
    DropdownMenuSub,
    DropdownMenuSubTrigger,
    DropdownMenuSubContent,
}
