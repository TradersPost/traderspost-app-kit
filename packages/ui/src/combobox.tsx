'use client'

import * as React from 'react'
import { Combobox as ComboboxPrimitive } from '@base-ui/react'
import { cn } from 'cn'

import { Button } from './button.tsx'
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from './input-group.tsx'
import { ChevronDownIcon, XIcon, CheckIcon } from 'lucide-react'

const Combobox = ComboboxPrimitive.Root

function ComboboxValue({ ...props }: ComboboxPrimitive.Value.Props) {
    return <ComboboxPrimitive.Value data-slot="combobox-value" {...props} />
}

function ComboboxTrigger({
    className,
    children,
    ...props
}: ComboboxPrimitive.Trigger.Props) {
    return (
        <ComboboxPrimitive.Trigger
            data-slot="combobox-trigger"
            className={cn('tp:[&_svg:not([class*=size-])]:size-4', className)}
            {...props}
        >
            {children}
            <ChevronDownIcon className="tp:pointer-events-none tp:size-4 tp:text-muted-foreground" />
        </ComboboxPrimitive.Trigger>
    )
}

function ComboboxClear({ className, ...props }: ComboboxPrimitive.Clear.Props) {
    return (
        <ComboboxPrimitive.Clear
            data-slot="combobox-clear"
            render={<InputGroupButton variant="ghost" size="icon-xs" />}
            className={cn(className)}
            {...props}
        >
            <XIcon className="tp:pointer-events-none" />
        </ComboboxPrimitive.Clear>
    )
}

function ComboboxInput({
    className,
    children,
    disabled = false,
    showTrigger = true,
    showClear = false,
    ...props
}: ComboboxPrimitive.Input.Props & {
    showTrigger?: boolean
    showClear?: boolean
}) {
    return (
        <InputGroup className={cn('tp:w-auto', className)}>
            <ComboboxPrimitive.Input
                render={<InputGroupInput disabled={disabled} />}
                {...props}
            />
            <InputGroupAddon align="inline-end">
                {showTrigger && (
                    <InputGroupButton
                        size="icon-xs"
                        variant="ghost"
                        render={<ComboboxTrigger />}
                        data-slot="input-group-button"
                        className="tp:group-has-data-[slot=combobox-clear]/input-group:hidden tp:data-pressed:bg-transparent"
                        disabled={disabled}
                    />
                )}
                {showClear && <ComboboxClear disabled={disabled} />}
            </InputGroupAddon>
            {children}
        </InputGroup>
    )
}

function ComboboxContent({
    className,
    side = 'bottom',
    sideOffset = 6,
    align = 'start',
    alignOffset = 0,
    anchor,
    ...props
}: ComboboxPrimitive.Popup.Props &
    Pick<
        ComboboxPrimitive.Positioner.Props,
        'side' | 'align' | 'sideOffset' | 'alignOffset' | 'anchor'
    >) {
    return (
        <ComboboxPrimitive.Portal>
            <ComboboxPrimitive.Positioner
                side={side}
                sideOffset={sideOffset}
                align={align}
                alignOffset={alignOffset}
                anchor={anchor}
                className="tp:isolate tp:z-50"
            >
                <ComboboxPrimitive.Popup
                    data-slot="combobox-content"
                    data-chips={!!anchor}
                    className={cn(
                        'tp: tp: tp:group/combobox-content tp:relative tp:max-h-(--available-height) tp:w-(--anchor-width) tp:max-w-(--available-width) tp:min-w-[calc(var(--anchor-width)+--spacing(7))] tp:origin-(--transform-origin) tp:overflow-hidden tp:rounded-lg tp:bg-popover tp:text-popover-foreground tp:shadow-md tp:ring-1 tp:ring-foreground/10 tp:duration-100 tp:data-[chips=true]:min-w-(--anchor-width) tp:data-[side=bottom]:slide-in-from-top-2 tp:data-[side=inline-end]:slide-in-from-left-2 tp:data-[side=inline-start]:slide-in-from-right-2 tp:data-[side=left]:slide-in-from-right-2 tp:data-[side=right]:slide-in-from-left-2 tp:data-[side=top]:slide-in-from-bottom-2 tp:*:data-[slot=input-group]:m-1 tp:*:data-[slot=input-group]:mb-0 tp:*:data-[slot=input-group]:h-8 tp:*:data-[slot=input-group]:border-input/30 tp:*:data-[slot=input-group]:bg-input/30 tp:*:data-[slot=input-group]:shadow-none tp:data-open:animate-in tp:data-open:fade-in-0 tp:data-open:zoom-in-95 tp:data-closed:animate-out tp:data-closed:fade-out-0 tp:data-closed:zoom-out-95',
                        className,
                    )}
                    {...props}
                />
            </ComboboxPrimitive.Positioner>
        </ComboboxPrimitive.Portal>
    )
}

function ComboboxList({ className, ...props }: ComboboxPrimitive.List.Props) {
    return (
        <ComboboxPrimitive.List
            data-slot="combobox-list"
            className={cn(
                'tp:no-scrollbar tp:max-h-[min(calc(--spacing(72)---spacing(9)),calc(var(--available-height)---spacing(9)))] tp:scroll-py-1 tp:overflow-y-auto tp:overscroll-contain tp:p-1 tp:data-empty:p-0',
                className,
            )}
            {...props}
        />
    )
}

function ComboboxItem({
    className,
    children,
    ...props
}: ComboboxPrimitive.Item.Props) {
    return (
        <ComboboxPrimitive.Item
            data-slot="combobox-item"
            className={cn(
                'tp:relative tp:flex tp:w-full tp:cursor-default tp:items-center tp:gap-2 tp:rounded-md tp:py-1 tp:pr-8 tp:pl-1.5 tp:text-sm tp:outline-hidden tp:select-none tp:data-highlighted:bg-accent tp:data-highlighted:text-accent-foreground tp:not-data-[variant=destructive]:data-highlighted:**:text-accent-foreground tp:data-disabled:pointer-events-none tp:data-disabled:opacity-50 tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0 tp:[&_svg:not([class*=size-])]:size-4',
                className,
            )}
            {...props}
        >
            {children}
            <ComboboxPrimitive.ItemIndicator
                render={
                    <span className="tp:pointer-events-none tp:absolute tp:right-2 tp:flex tp:size-4 tp:items-center tp:justify-center" />
                }
            >
                <CheckIcon className="tp:pointer-events-none" />
            </ComboboxPrimitive.ItemIndicator>
        </ComboboxPrimitive.Item>
    )
}

function ComboboxGroup({ className, ...props }: ComboboxPrimitive.Group.Props) {
    return (
        <ComboboxPrimitive.Group
            data-slot="combobox-group"
            className={cn(className)}
            {...props}
        />
    )
}

function ComboboxLabel({
    className,
    ...props
}: ComboboxPrimitive.GroupLabel.Props) {
    return (
        <ComboboxPrimitive.GroupLabel
            data-slot="combobox-label"
            className={cn(
                'tp:px-2 tp:py-1.5 tp:text-xs tp:text-muted-foreground',
                className,
            )}
            {...props}
        />
    )
}

function ComboboxCollection({ ...props }: ComboboxPrimitive.Collection.Props) {
    return (
        <ComboboxPrimitive.Collection
            data-slot="combobox-collection"
            {...props}
        />
    )
}

function ComboboxEmpty({ className, ...props }: ComboboxPrimitive.Empty.Props) {
    return (
        <ComboboxPrimitive.Empty
            data-slot="combobox-empty"
            className={cn(
                'tp:hidden tp:w-full tp:justify-center tp:py-2 tp:text-center tp:text-sm tp:text-muted-foreground tp:group-data-empty/combobox-content:flex',
                className,
            )}
            {...props}
        />
    )
}

function ComboboxSeparator({
    className,
    ...props
}: ComboboxPrimitive.Separator.Props) {
    return (
        <ComboboxPrimitive.Separator
            data-slot="combobox-separator"
            className={cn('tp:-mx-1 tp:my-1 tp:h-px tp:bg-border', className)}
            {...props}
        />
    )
}

function ComboboxChips({
    className,
    ...props
}: React.ComponentPropsWithRef<typeof ComboboxPrimitive.Chips> &
    ComboboxPrimitive.Chips.Props) {
    return (
        <ComboboxPrimitive.Chips
            data-slot="combobox-chips"
            className={cn(
                'tp:flex tp:min-h-8 tp:flex-wrap tp:items-center tp:gap-1 tp:rounded-lg tp:border tp:border-input tp:bg-transparent tp:bg-clip-padding tp:px-2.5 tp:py-1 tp:text-sm tp:transition-colors tp:focus-within:border-ring tp:focus-within:ring-3 tp:focus-within:ring-ring/50 tp:has-aria-invalid:border-destructive tp:has-aria-invalid:ring-3 tp:has-aria-invalid:ring-destructive/20 tp:has-data-[slot=combobox-chip]:px-1 tp:dark:bg-input/30 tp:dark:has-aria-invalid:border-destructive/50 tp:dark:has-aria-invalid:ring-destructive/40',
                className,
            )}
            {...props}
        />
    )
}

function ComboboxChip({
    className,
    children,
    showRemove = true,
    ...props
}: ComboboxPrimitive.Chip.Props & {
    showRemove?: boolean
}) {
    return (
        <ComboboxPrimitive.Chip
            data-slot="combobox-chip"
            className={cn(
                'tp:flex tp:h-[calc(--spacing(5.25))] tp:w-fit tp:items-center tp:justify-center tp:gap-1 tp:rounded-sm tp:bg-muted tp:px-1.5 tp:text-xs tp:font-medium tp:whitespace-nowrap tp:text-foreground tp:has-disabled:pointer-events-none tp:has-disabled:cursor-not-allowed tp:has-disabled:opacity-50 tp:has-data-[slot=combobox-chip-remove]:pr-0',
                className,
            )}
            {...props}
        >
            {children}
            {showRemove && (
                <ComboboxPrimitive.ChipRemove
                    render={<Button variant="ghost" size="icon-xs" />}
                    className="tp:-ml-1 tp:opacity-50 tp:hover:opacity-100"
                    data-slot="combobox-chip-remove"
                >
                    <XIcon className="tp:pointer-events-none" />
                </ComboboxPrimitive.ChipRemove>
            )}
        </ComboboxPrimitive.Chip>
    )
}

function ComboboxChipsInput({
    className,
    ...props
}: ComboboxPrimitive.Input.Props) {
    return (
        <ComboboxPrimitive.Input
            data-slot="combobox-chip-input"
            className={cn('tp:min-w-16 tp:flex-1 tp:outline-none', className)}
            {...props}
        />
    )
}

function useComboboxAnchor() {
    return React.useRef<HTMLDivElement | null>(null)
}

export {
    Combobox,
    ComboboxInput,
    ComboboxContent,
    ComboboxList,
    ComboboxItem,
    ComboboxGroup,
    ComboboxLabel,
    ComboboxCollection,
    ComboboxEmpty,
    ComboboxSeparator,
    ComboboxChips,
    ComboboxChip,
    ComboboxChipsInput,
    ComboboxTrigger,
    ComboboxValue,
    useComboboxAnchor,
}
