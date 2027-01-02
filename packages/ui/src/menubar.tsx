'use client'

import * as React from 'react'
import { Menu as MenuPrimitive } from '@base-ui/react/menu'
import { Menubar as MenubarPrimitive } from '@base-ui/react/menubar'
import { cn } from 'cn'

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuPortal,
    DropdownMenuRadioGroup,
    DropdownMenuSeparator,
    DropdownMenuShortcut,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from './dropdown-menu.tsx'
import { CheckIcon } from 'lucide-react'

function Menubar({ className, ...props }: MenubarPrimitive.Props) {
    return (
        <MenubarPrimitive
            data-slot="menubar"
            className={cn(
                'tp:flex tp:h-8 tp:items-center tp:gap-0.5 tp:rounded-lg tp:border tp:p-[3px]',
                className,
            )}
            {...props}
        />
    )
}

function MenubarMenu({ ...props }: React.ComponentProps<typeof DropdownMenu>) {
    return <DropdownMenu data-slot="menubar-menu" {...props} />
}

function MenubarGroup({
    ...props
}: React.ComponentProps<typeof DropdownMenuGroup>) {
    return <DropdownMenuGroup data-slot="menubar-group" {...props} />
}

function MenubarPortal({
    ...props
}: React.ComponentProps<typeof DropdownMenuPortal>) {
    return <DropdownMenuPortal data-slot="menubar-portal" {...props} />
}

function MenubarTrigger({
    className,
    ...props
}: React.ComponentProps<typeof DropdownMenuTrigger>) {
    return (
        <DropdownMenuTrigger
            data-slot="menubar-trigger"
            className={cn(
                'tp:flex tp:items-center tp:rounded-sm tp:px-1.5 tp:py-[2px] tp:text-sm tp:font-medium tp:outline-hidden tp:select-none tp:hover:bg-muted tp:aria-expanded:bg-muted',
                className,
            )}
            {...props}
        />
    )
}

function MenubarContent({
    className,
    align = 'start',
    alignOffset = -4,
    sideOffset = 8,
    ...props
}: React.ComponentProps<typeof DropdownMenuContent>) {
    return (
        <DropdownMenuContent
            data-slot="menubar-content"
            align={align}
            alignOffset={alignOffset}
            sideOffset={sideOffset}
            className={cn(
                'tp: tp: tp:min-w-36 tp:rounded-lg tp:bg-popover tp:p-1 tp:text-popover-foreground tp:shadow-md tp:ring-1 tp:ring-foreground/10 tp:duration-100 tp:data-[side=bottom]:slide-in-from-top-2 tp:data-[side=inline-end]:slide-in-from-left-2 tp:data-[side=inline-start]:slide-in-from-right-2 tp:data-[side=left]:slide-in-from-right-2 tp:data-[side=right]:slide-in-from-left-2 tp:data-[side=top]:slide-in-from-bottom-2 tp:data-open:animate-in tp:data-open:fade-in-0 tp:data-open:zoom-in-95',
                className,
            )}
            {...props}
        />
    )
}

function MenubarItem({
    className,
    inset,
    variant = 'default',
    ...props
}: React.ComponentProps<typeof DropdownMenuItem>) {
    return (
        <DropdownMenuItem
            data-slot="menubar-item"
            data-inset={inset}
            data-variant={variant}
            className={cn(
                'tp:group/menubar-item tp:gap-1.5 tp:rounded-md tp:px-1.5 tp:py-1 tp:text-sm tp:focus:bg-accent tp:focus:text-accent-foreground tp:not-data-[variant=destructive]:focus:**:text-accent-foreground tp:data-inset:pl-7 tp:data-[variant=destructive]:text-destructive tp:data-[variant=destructive]:focus:bg-destructive/10 tp:data-[variant=destructive]:focus:text-destructive tp:dark:data-[variant=destructive]:focus:bg-destructive/20 tp:data-disabled:opacity-50 tp:[&_svg:not([class*=size-])]:size-4 tp:data-[variant=destructive]:*:[svg]:text-destructive!',
                className,
            )}
            {...props}
        />
    )
}

function MenubarCheckboxItem({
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
            data-slot="menubar-checkbox-item"
            data-inset={inset}
            className={cn(
                'tp:relative tp:flex tp:cursor-default tp:items-center tp:gap-1.5 tp:rounded-md tp:py-1 tp:pr-1.5 tp:pl-7 tp:text-sm tp:outline-hidden tp:select-none tp:focus:bg-accent tp:focus:text-accent-foreground tp:focus:**:text-accent-foreground tp:data-inset:pl-7 tp:data-disabled:pointer-events-none tp:data-disabled:opacity-50 tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0',
                className,
            )}
            checked={checked}
            {...props}
        >
            <span className="tp:pointer-events-none tp:absolute tp:left-1.5 tp:flex tp:size-4 tp:items-center tp:justify-center tp:[&_svg:not([class*=size-])]:size-4">
                <MenuPrimitive.CheckboxItemIndicator>
                    <CheckIcon />
                </MenuPrimitive.CheckboxItemIndicator>
            </span>
            {children}
        </MenuPrimitive.CheckboxItem>
    )
}

function MenubarRadioGroup({
    ...props
}: React.ComponentProps<typeof DropdownMenuRadioGroup>) {
    return <DropdownMenuRadioGroup data-slot="menubar-radio-group" {...props} />
}

function MenubarRadioItem({
    className,
    children,
    inset,
    ...props
}: MenuPrimitive.RadioItem.Props & {
    inset?: boolean
}) {
    return (
        <MenuPrimitive.RadioItem
            data-slot="menubar-radio-item"
            data-inset={inset}
            className={cn(
                'tp:relative tp:flex tp:cursor-default tp:items-center tp:gap-1.5 tp:rounded-md tp:py-1 tp:pr-1.5 tp:pl-7 tp:text-sm tp:outline-hidden tp:select-none tp:focus:bg-accent tp:focus:text-accent-foreground tp:focus:**:text-accent-foreground tp:data-inset:pl-7 tp:data-disabled:pointer-events-none tp:data-disabled:opacity-50 tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0 tp:[&_svg:not([class*=size-])]:size-4',
                className,
            )}
            {...props}
        >
            <span className="tp:pointer-events-none tp:absolute tp:left-1.5 tp:flex tp:size-4 tp:items-center tp:justify-center tp:[&_svg:not([class*=size-])]:size-4">
                <MenuPrimitive.RadioItemIndicator>
                    <CheckIcon />
                </MenuPrimitive.RadioItemIndicator>
            </span>
            {children}
        </MenuPrimitive.RadioItem>
    )
}

function MenubarLabel({
    className,
    inset,
    ...props
}: React.ComponentProps<typeof DropdownMenuLabel> & {
    inset?: boolean
}) {
    return (
        <DropdownMenuLabel
            data-slot="menubar-label"
            data-inset={inset}
            className={cn(
                'tp:px-1.5 tp:py-1 tp:text-sm tp:font-medium tp:data-inset:pl-7',
                className,
            )}
            {...props}
        />
    )
}

function MenubarSeparator({
    className,
    ...props
}: React.ComponentProps<typeof DropdownMenuSeparator>) {
    return (
        <DropdownMenuSeparator
            data-slot="menubar-separator"
            className={cn('tp:-mx-1 tp:my-1 tp:h-px tp:bg-border', className)}
            {...props}
        />
    )
}

function MenubarShortcut({
    className,
    ...props
}: React.ComponentProps<typeof DropdownMenuShortcut>) {
    return (
        <DropdownMenuShortcut
            data-slot="menubar-shortcut"
            className={cn(
                'tp:ml-auto tp:text-xs tp:tracking-widest tp:text-muted-foreground tp:group-focus/menubar-item:text-accent-foreground',
                className,
            )}
            {...props}
        />
    )
}

function MenubarSub({
    ...props
}: React.ComponentProps<typeof DropdownMenuSub>) {
    return <DropdownMenuSub data-slot="menubar-sub" {...props} />
}

function MenubarSubTrigger({
    className,
    inset,
    ...props
}: React.ComponentProps<typeof DropdownMenuSubTrigger> & {
    inset?: boolean
}) {
    return (
        <DropdownMenuSubTrigger
            data-slot="menubar-sub-trigger"
            data-inset={inset}
            className={cn(
                'tp:gap-1.5 tp:rounded-md tp:px-1.5 tp:py-1 tp:text-sm tp:focus:bg-accent tp:focus:text-accent-foreground tp:data-inset:pl-7 tp:data-open:bg-accent tp:data-open:text-accent-foreground tp:[&_svg:not([class*=size-])]:size-4',
                className,
            )}
            {...props}
        />
    )
}

function MenubarSubContent({
    className,
    ...props
}: React.ComponentProps<typeof DropdownMenuSubContent>) {
    return (
        <DropdownMenuSubContent
            data-slot="menubar-sub-content"
            className={cn(
                'tp: tp: tp:min-w-32 tp:rounded-lg tp:bg-popover tp:p-1 tp:text-popover-foreground tp:shadow-lg tp:ring-1 tp:ring-foreground/10 tp:duration-100 tp:data-[side=bottom]:slide-in-from-top-2 tp:data-[side=left]:slide-in-from-right-2 tp:data-[side=right]:slide-in-from-left-2 tp:data-[side=top]:slide-in-from-bottom-2 tp:data-open:animate-in tp:data-open:fade-in-0 tp:data-open:zoom-in-95 tp:data-closed:animate-out tp:data-closed:fade-out-0 tp:data-closed:zoom-out-95',
                className,
            )}
            {...props}
        />
    )
}

export {
    Menubar,
    MenubarPortal,
    MenubarMenu,
    MenubarTrigger,
    MenubarContent,
    MenubarGroup,
    MenubarSeparator,
    MenubarLabel,
    MenubarItem,
    MenubarShortcut,
    MenubarCheckboxItem,
    MenubarRadioGroup,
    MenubarRadioItem,
    MenubarSub,
    MenubarSubTrigger,
    MenubarSubContent,
}
