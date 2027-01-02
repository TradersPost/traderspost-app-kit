'use client'

import * as React from 'react'
import { ContextMenu as ContextMenuPrimitive } from '@base-ui/react/context-menu'
import { cn } from 'cn'
import { ChevronRightIcon, CheckIcon } from 'lucide-react'

function ContextMenu({ ...props }: ContextMenuPrimitive.Root.Props) {
    return <ContextMenuPrimitive.Root data-slot="context-menu" {...props} />
}

function ContextMenuPortal({ ...props }: ContextMenuPrimitive.Portal.Props) {
    return (
        <ContextMenuPrimitive.Portal
            data-slot="context-menu-portal"
            {...props}
        />
    )
}

function ContextMenuTrigger({
    className,
    ...props
}: ContextMenuPrimitive.Trigger.Props) {
    return (
        <ContextMenuPrimitive.Trigger
            data-slot="context-menu-trigger"
            className={cn('tp:select-none', className)}
            {...props}
        />
    )
}

function ContextMenuContent({
    className,
    align = 'start',
    alignOffset = 4,
    side = 'right',
    sideOffset = 0,
    ...props
}: ContextMenuPrimitive.Popup.Props &
    Pick<
        ContextMenuPrimitive.Positioner.Props,
        'align' | 'alignOffset' | 'side' | 'sideOffset'
    >) {
    return (
        <ContextMenuPrimitive.Portal>
            <ContextMenuPrimitive.Positioner
                className="tp:isolate tp:z-50 tp:outline-none"
                align={align}
                alignOffset={alignOffset}
                side={side}
                sideOffset={sideOffset}
            >
                <ContextMenuPrimitive.Popup
                    data-slot="context-menu-content"
                    className={cn(
                        'tp: tp: tp:z-50 tp:max-h-(--available-height) tp:min-w-36 tp:origin-(--transform-origin) tp:overflow-x-hidden tp:overflow-y-auto tp:rounded-lg tp:bg-popover tp:p-1 tp:text-popover-foreground tp:shadow-md tp:ring-1 tp:ring-foreground/10 tp:duration-100 tp:outline-none tp:data-[side=bottom]:slide-in-from-top-2 tp:data-[side=inline-end]:slide-in-from-left-2 tp:data-[side=inline-start]:slide-in-from-right-2 tp:data-[side=left]:slide-in-from-right-2 tp:data-[side=right]:slide-in-from-left-2 tp:data-[side=top]:slide-in-from-bottom-2 tp:data-open:animate-in tp:data-open:fade-in-0 tp:data-open:zoom-in-95 tp:data-closed:animate-out tp:data-closed:fade-out-0 tp:data-closed:zoom-out-95',
                        className,
                    )}
                    {...props}
                />
            </ContextMenuPrimitive.Positioner>
        </ContextMenuPrimitive.Portal>
    )
}

function ContextMenuGroup({ ...props }: ContextMenuPrimitive.Group.Props) {
    return (
        <ContextMenuPrimitive.Group data-slot="context-menu-group" {...props} />
    )
}

function ContextMenuLabel({
    className,
    inset,
    ...props
}: ContextMenuPrimitive.GroupLabel.Props & {
    inset?: boolean
}) {
    return (
        <ContextMenuPrimitive.GroupLabel
            data-slot="context-menu-label"
            data-inset={inset}
            className={cn(
                'tp:px-1.5 tp:py-1 tp:text-xs tp:font-medium tp:text-muted-foreground tp:data-inset:pl-7',
                className,
            )}
            {...props}
        />
    )
}

function ContextMenuItem({
    className,
    inset,
    variant = 'default',
    ...props
}: ContextMenuPrimitive.Item.Props & {
    inset?: boolean
    variant?: 'default' | 'destructive'
}) {
    return (
        <ContextMenuPrimitive.Item
            data-slot="context-menu-item"
            data-inset={inset}
            data-variant={variant}
            className={cn(
                'tp:group/context-menu-item tp:relative tp:flex tp:cursor-default tp:items-center tp:gap-1.5 tp:rounded-md tp:px-1.5 tp:py-1 tp:text-sm tp:outline-hidden tp:select-none tp:focus:bg-accent tp:focus:text-accent-foreground tp:data-inset:pl-7 tp:data-[variant=destructive]:text-destructive tp:data-[variant=destructive]:focus:bg-destructive/10 tp:data-[variant=destructive]:focus:text-destructive tp:dark:data-[variant=destructive]:focus:bg-destructive/20 tp:data-disabled:pointer-events-none tp:data-disabled:opacity-50 tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0 tp:[&_svg:not([class*=size-])]:size-4 tp:focus:*:[svg]:text-accent-foreground tp:data-[variant=destructive]:*:[svg]:text-destructive',
                className,
            )}
            {...props}
        />
    )
}

function ContextMenuSub({ ...props }: ContextMenuPrimitive.SubmenuRoot.Props) {
    return (
        <ContextMenuPrimitive.SubmenuRoot
            data-slot="context-menu-sub"
            {...props}
        />
    )
}

function ContextMenuSubTrigger({
    className,
    inset,
    children,
    ...props
}: ContextMenuPrimitive.SubmenuTrigger.Props & {
    inset?: boolean
}) {
    return (
        <ContextMenuPrimitive.SubmenuTrigger
            data-slot="context-menu-sub-trigger"
            data-inset={inset}
            className={cn(
                'tp:flex tp:cursor-default tp:items-center tp:gap-1.5 tp:rounded-md tp:px-1.5 tp:py-1 tp:text-sm tp:outline-hidden tp:select-none tp:focus:bg-accent tp:focus:text-accent-foreground tp:data-inset:pl-7 tp:data-open:bg-accent tp:data-open:text-accent-foreground tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0 tp:[&_svg:not([class*=size-])]:size-4',
                className,
            )}
            {...props}
        >
            {children}
            <ChevronRightIcon className="tp:ml-auto" />
        </ContextMenuPrimitive.SubmenuTrigger>
    )
}

function ContextMenuSubContent({
    ...props
}: React.ComponentProps<typeof ContextMenuContent>) {
    return (
        <ContextMenuContent
            data-slot="context-menu-sub-content"
            className="tp: tp: tp:shadow-lg"
            side="right"
            {...props}
        />
    )
}

function ContextMenuCheckboxItem({
    className,
    children,
    checked,
    inset,
    ...props
}: ContextMenuPrimitive.CheckboxItem.Props & {
    inset?: boolean
}) {
    return (
        <ContextMenuPrimitive.CheckboxItem
            data-slot="context-menu-checkbox-item"
            data-inset={inset}
            className={cn(
                'tp:relative tp:flex tp:cursor-default tp:items-center tp:gap-1.5 tp:rounded-md tp:py-1 tp:pr-8 tp:pl-1.5 tp:text-sm tp:outline-hidden tp:select-none tp:focus:bg-accent tp:focus:text-accent-foreground tp:data-inset:pl-7 tp:data-disabled:pointer-events-none tp:data-disabled:opacity-50 tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0 tp:[&_svg:not([class*=size-])]:size-4',
                className,
            )}
            checked={checked}
            {...props}
        >
            <span className="tp:pointer-events-none tp:absolute tp:right-2">
                <ContextMenuPrimitive.CheckboxItemIndicator>
                    <CheckIcon />
                </ContextMenuPrimitive.CheckboxItemIndicator>
            </span>
            {children}
        </ContextMenuPrimitive.CheckboxItem>
    )
}

function ContextMenuRadioGroup({
    ...props
}: ContextMenuPrimitive.RadioGroup.Props) {
    return (
        <ContextMenuPrimitive.RadioGroup
            data-slot="context-menu-radio-group"
            {...props}
        />
    )
}

function ContextMenuRadioItem({
    className,
    children,
    inset,
    ...props
}: ContextMenuPrimitive.RadioItem.Props & {
    inset?: boolean
}) {
    return (
        <ContextMenuPrimitive.RadioItem
            data-slot="context-menu-radio-item"
            data-inset={inset}
            className={cn(
                'tp:relative tp:flex tp:cursor-default tp:items-center tp:gap-1.5 tp:rounded-md tp:py-1 tp:pr-8 tp:pl-1.5 tp:text-sm tp:outline-hidden tp:select-none tp:focus:bg-accent tp:focus:text-accent-foreground tp:data-inset:pl-7 tp:data-disabled:pointer-events-none tp:data-disabled:opacity-50 tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0 tp:[&_svg:not([class*=size-])]:size-4',
                className,
            )}
            {...props}
        >
            <span className="tp:pointer-events-none tp:absolute tp:right-2">
                <ContextMenuPrimitive.RadioItemIndicator>
                    <CheckIcon />
                </ContextMenuPrimitive.RadioItemIndicator>
            </span>
            {children}
        </ContextMenuPrimitive.RadioItem>
    )
}

function ContextMenuSeparator({
    className,
    ...props
}: ContextMenuPrimitive.Separator.Props) {
    return (
        <ContextMenuPrimitive.Separator
            data-slot="context-menu-separator"
            className={cn('tp:-mx-1 tp:my-1 tp:h-px tp:bg-border', className)}
            {...props}
        />
    )
}

function ContextMenuShortcut({
    className,
    ...props
}: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="context-menu-shortcut"
            className={cn(
                'tp:ml-auto tp:text-xs tp:tracking-widest tp:text-muted-foreground tp:group-focus/context-menu-item:text-accent-foreground',
                className,
            )}
            {...props}
        />
    )
}

export {
    ContextMenu,
    ContextMenuTrigger,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuCheckboxItem,
    ContextMenuRadioItem,
    ContextMenuLabel,
    ContextMenuSeparator,
    ContextMenuShortcut,
    ContextMenuGroup,
    ContextMenuPortal,
    ContextMenuSub,
    ContextMenuSubContent,
    ContextMenuSubTrigger,
    ContextMenuRadioGroup,
}
