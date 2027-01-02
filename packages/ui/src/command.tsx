import * as React from 'react'
import { Command as CommandPrimitive } from 'cmdk'
import { cn } from 'cn'

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from './dialog.tsx'
import { InputGroup, InputGroupAddon } from './input-group.tsx'
import { SearchIcon, CheckIcon } from 'lucide-react'

function Command({
    className,
    ...props
}: React.ComponentProps<typeof CommandPrimitive>) {
    return (
        <CommandPrimitive
            data-slot="command"
            className={cn(
                'tp:flex tp:size-full tp:flex-col tp:overflow-hidden tp:rounded-xl! tp:bg-popover tp:p-1 tp:text-popover-foreground',
                className,
            )}
            {...props}
        />
    )
}

function CommandDialog({
    title = 'Command Palette',
    description = 'Search for a command to run...',
    children,
    className,
    showCloseButton = false,
    ...props
}: Omit<React.ComponentProps<typeof Dialog>, 'children'> & {
    title?: string
    description?: string
    className?: string
    showCloseButton?: boolean
    children: React.ReactNode
}) {
    return (
        <Dialog {...props}>
            <DialogHeader className="tp:sr-only">
                <DialogTitle>{title}</DialogTitle>
                <DialogDescription>{description}</DialogDescription>
            </DialogHeader>
            <DialogContent
                className={cn(
                    'tp:top-1/3 tp:translate-y-0 tp:overflow-hidden tp:rounded-xl! tp:p-0',
                    className,
                )}
                showCloseButton={showCloseButton}
            >
                {children}
            </DialogContent>
        </Dialog>
    )
}

function CommandInput({
    className,
    ...props
}: React.ComponentProps<typeof CommandPrimitive.Input>) {
    return (
        <div data-slot="command-input-wrapper" className="tp:p-1 tp:pb-0">
            <InputGroup className="tp:h-8! tp:rounded-lg! tp:border-input/30 tp:bg-input/30 tp:shadow-none! tp:*:data-[slot=input-group-addon]:pl-2!">
                <CommandPrimitive.Input
                    data-slot="command-input"
                    className={cn(
                        'tp:w-full tp:text-sm tp:outline-hidden tp:disabled:cursor-not-allowed tp:disabled:opacity-50',
                        className,
                    )}
                    {...props}
                />
                <InputGroupAddon>
                    <SearchIcon className="tp:size-4 tp:shrink-0 tp:opacity-50" />
                </InputGroupAddon>
            </InputGroup>
        </div>
    )
}

function CommandList({
    className,
    ...props
}: React.ComponentProps<typeof CommandPrimitive.List>) {
    return (
        <CommandPrimitive.List
            data-slot="command-list"
            className={cn(
                'tp:no-scrollbar tp:max-h-72 tp:scroll-py-1 tp:overflow-x-hidden tp:overflow-y-auto tp:outline-none',
                className,
            )}
            {...props}
        />
    )
}

function CommandEmpty({
    className,
    ...props
}: React.ComponentProps<typeof CommandPrimitive.Empty>) {
    return (
        <CommandPrimitive.Empty
            data-slot="command-empty"
            className={cn('tp:py-6 tp:text-center tp:text-sm', className)}
            {...props}
        />
    )
}

function CommandGroup({
    className,
    ...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
    return (
        <CommandPrimitive.Group
            data-slot="command-group"
            className={cn(
                'tp:overflow-hidden tp:p-1 tp:text-foreground tp:**:[[cmdk-group-heading]]:px-2 tp:**:[[cmdk-group-heading]]:py-1.5 tp:**:[[cmdk-group-heading]]:text-xs tp:**:[[cmdk-group-heading]]:font-medium tp:**:[[cmdk-group-heading]]:text-muted-foreground',
                className,
            )}
            {...props}
        />
    )
}

function CommandSeparator({
    className,
    ...props
}: React.ComponentProps<typeof CommandPrimitive.Separator>) {
    return (
        <CommandPrimitive.Separator
            data-slot="command-separator"
            className={cn('tp:-mx-1 tp:h-px tp:bg-border', className)}
            {...props}
        />
    )
}

function CommandItem({
    className,
    children,
    ...props
}: React.ComponentProps<typeof CommandPrimitive.Item>) {
    return (
        <CommandPrimitive.Item
            data-slot="command-item"
            className={cn(
                'tp:group/command-item tp:relative tp:flex tp:cursor-default tp:items-center tp:gap-2 tp:rounded-sm tp:px-2 tp:py-1.5 tp:text-sm tp:outline-hidden tp:select-none tp:in-data-[slot=dialog-content]:rounded-lg! tp:data-[disabled=true]:pointer-events-none tp:data-[disabled=true]:opacity-50 tp:data-selected:bg-muted tp:data-selected:text-foreground tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0 tp:[&_svg:not([class*=size-])]:size-4 tp:data-selected:*:[svg]:text-foreground',
                className,
            )}
            {...props}
        >
            {children}
            <CheckIcon className="tp:ml-auto tp:opacity-0 tp:group-has-data-[slot=command-shortcut]/command-item:hidden tp:group-data-[checked=true]/command-item:opacity-100" />
        </CommandPrimitive.Item>
    )
}

function CommandShortcut({
    className,
    ...props
}: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="command-shortcut"
            className={cn(
                'tp:ml-auto tp:text-xs tp:tracking-widest tp:text-muted-foreground tp:group-data-selected/command-item:text-foreground',
                className,
            )}
            {...props}
        />
    )
}

export {
    Command,
    CommandDialog,
    CommandInput,
    CommandList,
    CommandEmpty,
    CommandGroup,
    CommandItem,
    CommandShortcut,
    CommandSeparator,
}
