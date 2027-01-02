import * as React from 'react'
import { AlertDialog as AlertDialogPrimitive } from '@base-ui/react/alert-dialog'
import { cn } from 'cn'

import { Button } from './button.tsx'

function AlertDialog({ ...props }: AlertDialogPrimitive.Root.Props) {
    return <AlertDialogPrimitive.Root data-slot="alert-dialog" {...props} />
}

function AlertDialogTrigger({ ...props }: AlertDialogPrimitive.Trigger.Props) {
    return (
        <AlertDialogPrimitive.Trigger
            data-slot="alert-dialog-trigger"
            {...props}
        />
    )
}

function AlertDialogPortal({ ...props }: AlertDialogPrimitive.Portal.Props) {
    return (
        <AlertDialogPrimitive.Portal
            data-slot="alert-dialog-portal"
            {...props}
        />
    )
}

function AlertDialogOverlay({
    className,
    ...props
}: AlertDialogPrimitive.Backdrop.Props) {
    return (
        <AlertDialogPrimitive.Backdrop
            data-slot="alert-dialog-overlay"
            className={cn(
                'tp:fixed tp:inset-0 tp:isolate tp:z-50 tp:bg-black/10 tp:duration-100 tp:supports-backdrop-filter:backdrop-blur-xs tp:data-open:animate-in tp:data-open:fade-in-0 tp:data-closed:animate-out tp:data-closed:fade-out-0',
                className,
            )}
            {...props}
        />
    )
}

function AlertDialogContent({
    className,
    size = 'default',
    ...props
}: AlertDialogPrimitive.Popup.Props & {
    size?: 'default' | 'sm'
}) {
    return (
        <AlertDialogPortal>
            <AlertDialogOverlay />
            <AlertDialogPrimitive.Popup
                data-slot="alert-dialog-content"
                data-size={size}
                className={cn(
                    'tp:group/alert-dialog-content tp:fixed tp:top-1/2 tp:left-1/2 tp:z-50 tp:grid tp:w-full tp:-translate-x-1/2 tp:-translate-y-1/2 tp:gap-4 tp:rounded-xl tp:bg-popover tp:p-4 tp:text-popover-foreground tp:ring-1 tp:ring-foreground/10 tp:duration-100 tp:outline-none tp:data-[size=default]:max-w-xs tp:data-[size=sm]:max-w-xs tp:data-[size=default]:sm:max-w-sm tp:data-open:animate-in tp:data-open:fade-in-0 tp:data-open:zoom-in-95 tp:data-closed:animate-out tp:data-closed:fade-out-0 tp:data-closed:zoom-out-95',
                    className,
                )}
                {...props}
            />
        </AlertDialogPortal>
    )
}

function AlertDialogHeader({
    className,
    ...props
}: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="alert-dialog-header"
            className={cn(
                'tp:grid tp:grid-rows-[auto_1fr] tp:place-items-center tp:gap-1.5 tp:text-center tp:has-data-[slot=alert-dialog-media]:grid-rows-[auto_auto_1fr] tp:has-data-[slot=alert-dialog-media]:gap-x-4 tp:sm:group-data-[size=default]/alert-dialog-content:place-items-start tp:sm:group-data-[size=default]/alert-dialog-content:text-left tp:sm:group-data-[size=default]/alert-dialog-content:has-data-[slot=alert-dialog-media]:grid-rows-[auto_1fr]',
                className,
            )}
            {...props}
        />
    )
}

function AlertDialogFooter({
    className,
    ...props
}: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="alert-dialog-footer"
            className={cn(
                'tp:-mx-4 tp:-mb-4 tp:flex tp:flex-col-reverse tp:gap-2 tp:rounded-b-xl tp:border-t tp:bg-muted/50 tp:p-4 tp:group-data-[size=sm]/alert-dialog-content:grid tp:group-data-[size=sm]/alert-dialog-content:grid-cols-2 tp:sm:flex-row tp:sm:justify-end',
                className,
            )}
            {...props}
        />
    )
}

function AlertDialogMedia({
    className,
    ...props
}: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="alert-dialog-media"
            className={cn(
                'tp:mb-2 tp:inline-flex tp:size-10 tp:items-center tp:justify-center tp:rounded-md tp:bg-muted tp:sm:group-data-[size=default]/alert-dialog-content:row-span-2 tp:*:[svg:not([class*=size-])]:size-6',
                className,
            )}
            {...props}
        />
    )
}

function AlertDialogTitle({
    className,
    ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Title>) {
    return (
        <AlertDialogPrimitive.Title
            data-slot="alert-dialog-title"
            className={cn(
                'tp: tp:text-base tp:font-medium tp:sm:group-data-[size=default]/alert-dialog-content:group-has-data-[slot=alert-dialog-media]/alert-dialog-content:col-start-2',
                className,
            )}
            {...props}
        />
    )
}

function AlertDialogDescription({
    className,
    ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Description>) {
    return (
        <AlertDialogPrimitive.Description
            data-slot="alert-dialog-description"
            className={cn(
                'tp:text-sm tp:text-balance tp:text-muted-foreground tp:md:text-pretty tp:*:[a]:underline tp:*:[a]:underline-offset-3 tp:*:[a]:hover:text-foreground',
                className,
            )}
            {...props}
        />
    )
}

function AlertDialogAction({
    className,
    ...props
}: React.ComponentProps<typeof Button>) {
    return (
        <Button
            data-slot="alert-dialog-action"
            className={cn(className)}
            {...props}
        />
    )
}

function AlertDialogCancel({
    className,
    variant = 'outline',
    size = 'default',
    ...props
}: AlertDialogPrimitive.Close.Props &
    Pick<React.ComponentProps<typeof Button>, 'variant' | 'size'>) {
    return (
        <AlertDialogPrimitive.Close
            data-slot="alert-dialog-cancel"
            className={cn(className)}
            render={<Button variant={variant} size={size} />}
            {...props}
        />
    )
}

export {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogMedia,
    AlertDialogOverlay,
    AlertDialogPortal,
    AlertDialogTitle,
    AlertDialogTrigger,
}
