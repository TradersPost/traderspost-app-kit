'use client'

import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

import { Button } from './button.tsx'
import { Input } from './input.tsx'
import { Textarea } from './textarea.tsx'

function InputGroup({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="input-group"
            role="group"
            className={cn(
                'tp:group/input-group tp:relative tp:flex tp:h-8 tp:w-full tp:min-w-0 tp:items-center tp:rounded-lg tp:border tp:border-input tp:transition-colors tp:outline-none tp:in-data-[slot=combobox-content]:focus-within:border-inherit tp:in-data-[slot=combobox-content]:focus-within:ring-0 tp:has-[>[data-align=block-end]]:h-auto tp:has-[>[data-align=block-end]]:flex-col tp:has-[>[data-align=block-start]]:h-auto tp:has-[>[data-align=block-start]]:flex-col tp:has-[>textarea]:h-auto tp:dark:bg-input/30 tp:has-disabled:[&:not(:has([popover]_:disabled))]:bg-input/50 tp:has-disabled:[&:not(:has([popover]_:disabled))]:opacity-50 tp:dark:has-disabled:[&:not(:has([popover]_:disabled))]:bg-input/80 tp:has-[[data-slot=input-group-control]:focus-visible]:[&:not(:has([popover]_[data-slot=input-group-control]:focus-visible))]:border-ring tp:has-[[data-slot=input-group-control]:focus-visible]:[&:not(:has([popover]_[data-slot=input-group-control]:focus-visible))]:ring-3 tp:has-[[data-slot=input-group-control]:focus-visible]:[&:not(:has([popover]_[data-slot=input-group-control]:focus-visible))]:ring-ring/50 tp:has-[[data-slot][aria-invalid=true]]:[&:not(:has([popover]_[data-slot][aria-invalid=true]))]:border-destructive tp:has-[[data-slot][aria-invalid=true]]:[&:not(:has([popover]_[data-slot][aria-invalid=true]))]:ring-3 tp:has-[[data-slot][aria-invalid=true]]:[&:not(:has([popover]_[data-slot][aria-invalid=true]))]:ring-destructive/20 tp:dark:has-[[data-slot][aria-invalid=true]]:[&:not(:has([popover]_[data-slot][aria-invalid=true]))]:ring-destructive/40 tp:has-[>[data-align=block-end]]:[&>input]:pt-3 tp:has-[>[data-align=block-start]]:[&>input]:pb-3 tp:has-[>[data-align=inline-end]]:[&>input]:pr-1.5 tp:has-[>[data-align=inline-start]]:[&>input]:pl-1.5',
                className,
            )}
            {...props}
        />
    )
}

const inputGroupAddonVariants = cva(
    'tp:flex tp:h-auto tp:cursor-text tp:items-center tp:justify-center tp:gap-2 tp:py-1.5 tp:text-sm tp:font-medium tp:text-muted-foreground tp:select-none tp:group-data-[disabled=true]/input-group:opacity-50 tp:[&>kbd]:rounded-[calc(var(--radius)-5px)] tp:[&>svg:not([class*=size-])]:size-4',
    {
        variants: {
            align: {
                'inline-start':
                    'tp:order-first tp:pl-2 tp:has-[>button]:ml-[-0.3rem] tp:has-[>kbd]:ml-[-0.15rem]',
                'inline-end':
                    'tp:order-last tp:pr-2 tp:has-[>button]:mr-[-0.3rem] tp:has-[>kbd]:mr-[-0.15rem]',
                'block-start':
                    'tp:order-first tp:w-full tp:justify-start tp:px-2.5 tp:pt-2 tp:group-has-[>input]/input-group:pt-2 tp:[.border-b]:pb-2',
                'block-end':
                    'tp:order-last tp:w-full tp:justify-start tp:px-2.5 tp:pb-2 tp:group-has-[>input]/input-group:pb-2 tp:[.border-t]:pt-2',
            },
        },
        defaultVariants: {
            align: 'inline-start',
        },
    },
)

function InputGroupAddon({
    className,
    align = 'inline-start',
    ...props
}: React.ComponentProps<'div'> & VariantProps<typeof inputGroupAddonVariants>) {
    return (
        <div
            role="group"
            data-slot="input-group-addon"
            data-align={align}
            className={cn(inputGroupAddonVariants({ align }), className)}
            onClick={e => {
                if ((e.target as HTMLElement).closest('button')) {
                    return
                }
                e.currentTarget.parentElement?.querySelector('input')?.focus()
            }}
            {...props}
        />
    )
}

const inputGroupButtonVariants = cva(
    'tp:flex tp:items-center tp:gap-2 tp:text-sm tp:shadow-none',
    {
        variants: {
            size: {
                xs: 'tp:h-6 tp:gap-1 tp:rounded-[calc(var(--radius)-3px)] tp:px-1.5 tp:[&>svg:not([class*=size-])]:size-3.5',
                sm: 'tp:',
                'icon-xs':
                    'tp:size-6 tp:rounded-[calc(var(--radius)-3px)] tp:p-0 tp:has-[>svg]:p-0',
                'icon-sm': 'tp:size-8 tp:p-0 tp:has-[>svg]:p-0',
            },
        },
        defaultVariants: {
            size: 'xs',
        },
    },
)

function InputGroupButton({
    className,
    type = 'button',
    variant = 'ghost',
    size = 'xs',
    ...props
}: Omit<React.ComponentProps<typeof Button>, 'size' | 'type'> &
    VariantProps<typeof inputGroupButtonVariants> & {
        type?: 'button' | 'submit' | 'reset'
    }) {
    return (
        <Button
            type={type}
            data-size={size}
            variant={variant}
            className={cn(inputGroupButtonVariants({ size }), className)}
            {...props}
        />
    )
}

function InputGroupText({ className, ...props }: React.ComponentProps<'span'>) {
    return (
        <span
            className={cn(
                'tp:flex tp:items-center tp:gap-2 tp:text-sm tp:text-muted-foreground tp:[&_svg]:pointer-events-none tp:[&_svg:not([class*=size-])]:size-4',
                className,
            )}
            {...props}
        />
    )
}

function InputGroupInput({
    className,
    ...props
}: React.ComponentProps<'input'>) {
    return (
        <Input
            data-slot="input-group-control"
            className={cn(
                'tp:flex-1 tp:rounded-none tp:border-0 tp:bg-transparent tp:shadow-none tp:ring-0 tp:focus-visible:ring-0 tp:disabled:bg-transparent tp:aria-invalid:ring-0 tp:dark:bg-transparent tp:dark:disabled:bg-transparent',
                className,
            )}
            {...props}
        />
    )
}

function InputGroupTextarea({
    className,
    ...props
}: React.ComponentProps<'textarea'>) {
    return (
        <Textarea
            data-slot="input-group-control"
            className={cn(
                'tp:flex-1 tp:resize-none tp:rounded-none tp:border-0 tp:bg-transparent tp:py-2 tp:shadow-none tp:ring-0 tp:focus-visible:ring-0 tp:disabled:bg-transparent tp:aria-invalid:ring-0 tp:dark:bg-transparent tp:dark:disabled:bg-transparent',
                className,
            )}
            {...props}
        />
    )
}

export {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupText,
    InputGroupInput,
    InputGroupTextarea,
}
