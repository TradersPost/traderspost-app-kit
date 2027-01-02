'use client'

import * as React from 'react'
import { Select as SelectPrimitive } from '@base-ui/react/select'
import { cn } from 'cn'
import { ChevronDownIcon, CheckIcon, ChevronUpIcon } from 'lucide-react'

const Select = SelectPrimitive.Root

function SelectGroup({ className, ...props }: SelectPrimitive.Group.Props) {
    return (
        <SelectPrimitive.Group
            data-slot="select-group"
            className={cn('tp:scroll-my-1 tp:p-1', className)}
            {...props}
        />
    )
}

function SelectValue({ className, ...props }: SelectPrimitive.Value.Props) {
    return (
        <SelectPrimitive.Value
            data-slot="select-value"
            className={cn('tp:flex tp:flex-1 tp:text-left', className)}
            {...props}
        />
    )
}

function SelectTrigger({
    className,
    size = 'default',
    children,
    ...props
}: SelectPrimitive.Trigger.Props & {
    size?: 'sm' | 'default'
}) {
    return (
        <SelectPrimitive.Trigger
            data-slot="select-trigger"
            data-size={size}
            className={cn(
                'tp:flex tp:w-fit tp:items-center tp:justify-between tp:gap-1.5 tp:rounded-lg tp:border tp:border-input tp:bg-transparent tp:py-2 tp:pr-2 tp:pl-2.5 tp:text-sm tp:whitespace-nowrap tp:transition-colors tp:outline-none tp:select-none tp:focus-visible:border-ring tp:focus-visible:ring-3 tp:focus-visible:ring-ring/50 tp:disabled:cursor-not-allowed tp:disabled:opacity-50 tp:aria-invalid:border-destructive tp:aria-invalid:ring-3 tp:aria-invalid:ring-destructive/20 tp:data-placeholder:text-muted-foreground tp:data-[size=default]:h-8 tp:data-[size=sm]:h-7 tp:data-[size=sm]:rounded-[min(var(--radius-md),10px)] tp:*:data-[slot=select-value]:line-clamp-1 tp:*:data-[slot=select-value]:flex tp:*:data-[slot=select-value]:items-center tp:*:data-[slot=select-value]:gap-1.5 tp:dark:bg-input/30 tp:dark:hover:bg-input/50 tp:dark:aria-invalid:border-destructive/50 tp:dark:aria-invalid:ring-destructive/40 tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0 tp:[&_svg:not([class*=size-])]:size-4',
                className,
            )}
            {...props}
        >
            {children}
            <SelectPrimitive.Icon
                render={
                    <ChevronDownIcon className="tp:pointer-events-none tp:size-4 tp:text-muted-foreground" />
                }
            />
        </SelectPrimitive.Trigger>
    )
}

function SelectContent({
    className,
    children,
    side = 'bottom',
    sideOffset = 4,
    align = 'center',
    alignOffset = 0,
    alignItemWithTrigger = true,
    ...props
}: SelectPrimitive.Popup.Props &
    Pick<
        SelectPrimitive.Positioner.Props,
        'align' | 'alignOffset' | 'side' | 'sideOffset' | 'alignItemWithTrigger'
    >) {
    return (
        <SelectPrimitive.Portal>
            <SelectPrimitive.Positioner
                side={side}
                sideOffset={sideOffset}
                align={align}
                alignOffset={alignOffset}
                alignItemWithTrigger={alignItemWithTrigger}
                className="tp:isolate tp:z-50"
            >
                <SelectPrimitive.Popup
                    data-slot="select-content"
                    data-align-trigger={alignItemWithTrigger}
                    className={cn(
                        'tp: tp: tp:relative tp:isolate tp:z-50 tp:max-h-(--available-height) tp:w-(--anchor-width) tp:min-w-36 tp:origin-(--transform-origin) tp:overflow-x-hidden tp:overflow-y-auto tp:rounded-lg tp:bg-popover tp:text-popover-foreground tp:shadow-md tp:ring-1 tp:ring-foreground/10 tp:duration-100 tp:data-[align-trigger=true]:animate-none tp:data-[side=bottom]:slide-in-from-top-2 tp:data-[side=inline-end]:slide-in-from-left-2 tp:data-[side=inline-start]:slide-in-from-right-2 tp:data-[side=left]:slide-in-from-right-2 tp:data-[side=right]:slide-in-from-left-2 tp:data-[side=top]:slide-in-from-bottom-2 tp:data-open:animate-in tp:data-open:fade-in-0 tp:data-open:zoom-in-95 tp:data-closed:animate-out tp:data-closed:fade-out-0 tp:data-closed:zoom-out-95',
                        className,
                    )}
                    {...props}
                >
                    <SelectScrollUpButton />
                    <SelectPrimitive.List>{children}</SelectPrimitive.List>
                    <SelectScrollDownButton />
                </SelectPrimitive.Popup>
            </SelectPrimitive.Positioner>
        </SelectPrimitive.Portal>
    )
}

function SelectLabel({
    className,
    ...props
}: SelectPrimitive.GroupLabel.Props) {
    return (
        <SelectPrimitive.GroupLabel
            data-slot="select-label"
            className={cn(
                'tp:px-1.5 tp:py-1 tp:text-xs tp:text-muted-foreground',
                className,
            )}
            {...props}
        />
    )
}

function SelectItem({
    className,
    children,
    ...props
}: SelectPrimitive.Item.Props) {
    return (
        <SelectPrimitive.Item
            data-slot="select-item"
            className={cn(
                'tp:relative tp:flex tp:w-full tp:cursor-default tp:items-center tp:gap-1.5 tp:rounded-md tp:py-1 tp:pr-8 tp:pl-1.5 tp:text-sm tp:outline-hidden tp:select-none tp:focus:bg-accent tp:focus:text-accent-foreground tp:not-data-[variant=destructive]:focus:**:text-accent-foreground tp:data-disabled:pointer-events-none tp:data-disabled:opacity-50 tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0 tp:[&_svg:not([class*=size-])]:size-4 tp:*:[span]:last:flex tp:*:[span]:last:items-center tp:*:[span]:last:gap-2',
                className,
            )}
            {...props}
        >
            <SelectPrimitive.ItemText className="tp:flex tp:flex-1 tp:shrink-0 tp:gap-2 tp:whitespace-nowrap">
                {children}
            </SelectPrimitive.ItemText>
            <SelectPrimitive.ItemIndicator
                render={
                    <span className="tp:pointer-events-none tp:absolute tp:right-2 tp:flex tp:size-4 tp:items-center tp:justify-center" />
                }
            >
                <CheckIcon className="tp:pointer-events-none" />
            </SelectPrimitive.ItemIndicator>
        </SelectPrimitive.Item>
    )
}

function SelectSeparator({
    className,
    ...props
}: SelectPrimitive.Separator.Props) {
    return (
        <SelectPrimitive.Separator
            data-slot="select-separator"
            className={cn(
                'tp:pointer-events-none tp:-mx-1 tp:my-1 tp:h-px tp:bg-border',
                className,
            )}
            {...props}
        />
    )
}

function SelectScrollUpButton({
    className,
    ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpArrow>) {
    return (
        <SelectPrimitive.ScrollUpArrow
            data-slot="select-scroll-up-button"
            className={cn(
                'tp:top-0 tp:z-10 tp:flex tp:w-full tp:cursor-default tp:items-center tp:justify-center tp:bg-popover tp:py-1 tp:[&_svg:not([class*=size-])]:size-4',
                className,
            )}
            {...props}
        >
            <ChevronUpIcon />
        </SelectPrimitive.ScrollUpArrow>
    )
}

function SelectScrollDownButton({
    className,
    ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownArrow>) {
    return (
        <SelectPrimitive.ScrollDownArrow
            data-slot="select-scroll-down-button"
            className={cn(
                'tp:bottom-0 tp:z-10 tp:flex tp:w-full tp:cursor-default tp:items-center tp:justify-center tp:bg-popover tp:py-1 tp:[&_svg:not([class*=size-])]:size-4',
                className,
            )}
            {...props}
        >
            <ChevronDownIcon />
        </SelectPrimitive.ScrollDownArrow>
    )
}

export {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectScrollDownButton,
    SelectScrollUpButton,
    SelectSeparator,
    SelectTrigger,
    SelectValue,
}
