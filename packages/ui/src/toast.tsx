'use client'

import * as React from 'react'
import { Toast as ToastPrimitive } from '@base-ui/react/toast'
import { cn } from 'cn'

import { Button } from './button.tsx'
import {
    XIcon,
    CircleCheckIcon,
    InfoIcon,
    TriangleAlertIcon,
    OctagonXIcon,
    Loader2Icon,
} from 'lucide-react'

const toast = ToastPrimitive.createToastManager()

function ToastProvider({ ...props }: ToastPrimitive.Provider.Props) {
    return <ToastPrimitive.Provider {...props} />
}

function ToastPortal({ ...props }: ToastPrimitive.Portal.Props) {
    return <ToastPrimitive.Portal data-slot="toast-portal" {...props} />
}

function ToastViewport({ className, ...props }: ToastPrimitive.Viewport.Props) {
    return (
        <ToastPrimitive.Viewport
            data-slot="toast-viewport"
            className={cn(
                'tp:pointer-events-none tp:fixed tp:inset-x-4 tp:bottom-4 tp:z-50 tp:mx-auto tp:w-auto tp:max-w-sm tp:outline-none tp:sm:right-4 tp:sm:left-auto tp:sm:mx-0 tp:sm:w-full',
                className,
            )}
            {...props}
        />
    )
}

function Toast({ className, ...props }: ToastPrimitive.Root.Props) {
    return (
        <ToastPrimitive.Root
            data-slot="toast"
            className={cn(
                'tp:group/toast tp:pointer-events-auto tp:absolute tp:right-0 tp:bottom-0 tp:z-[calc(1000-var(--toast-index))] tp:w-full tp:origin-bottom tp:rounded-2xl tp:border tp:bg-popover tp:text-popover-foreground tp:shadow-lg tp:will-change-transform tp:outline-none tp:select-none tp:focus-visible:border-ring tp:focus-visible:ring-[3px] tp:focus-visible:ring-ring/50',
                'tp:[--gap:0.75rem] tp:[--height:var(--toast-frontmost-height,var(--toast-height))] tp:[--offset-y:calc(var(--toast-offset-y)*-1+calc(var(--toast-index)*var(--gap)*-1)+var(--toast-swipe-movement-y))] tp:[--peek:0.75rem] tp:[--scale:calc(max(0,1-(var(--toast-index)*0.1)))] tp:[--shrink:calc(1-var(--scale))]',
                'tp:h-(--height) tp:[transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)-(var(--toast-index)*var(--peek))-(var(--shrink)*var(--height))))_scale(var(--scale))] tp:[transition:transform_500ms_cubic-bezier(0.22,1,0.36,1),opacity_500ms,height_150ms]',
                'tp:after:absolute tp:after:top-full tp:after:left-0 tp:after:h-[calc(var(--gap)+1px)] tp:after:w-full tp:after:content-[]',
                'tp:data-expanded:h-(--toast-height) tp:data-expanded:[transform:translateX(var(--toast-swipe-movement-x))_translateY(var(--offset-y))]',
                'tp:data-limited:opacity-0 tp:data-starting-style:[transform:translateY(150%)]',
                'tp:[&[data-ending-style]:not([data-limited]):not([data-swipe-direction])]:[transform:translateY(150%)]',
                'tp:data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]',
                'tp:data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]',
                'tp:data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]',
                'tp:data-ending-style:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]',
                'tp:data-expanded:data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]',
                'tp:data-expanded:data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]',
                'tp:data-expanded:data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]',
                'tp:data-expanded:data-ending-style:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]',
                className,
            )}
            {...props}
        />
    )
}

function ToastContent({ className, ...props }: ToastPrimitive.Content.Props) {
    return (
        <ToastPrimitive.Content
            data-slot="toast-content"
            className={cn(
                'tp:flex tp:h-full tp:items-center tp:gap-3 tp:overflow-hidden tp:p-4 tp:transition-opacity tp:duration-250 tp:ease-[cubic-bezier(0.22,1,0.36,1)] tp:data-behind:opacity-0 tp:data-expanded:opacity-100',
                className,
            )}
            {...props}
        />
    )
}

function ToastTitle({ className, ...props }: ToastPrimitive.Title.Props) {
    return (
        <ToastPrimitive.Title
            data-slot="toast-title"
            className={cn('tp:text-sm tp:font-medium', className)}
            {...props}
        />
    )
}

function ToastDescription({
    className,
    ...props
}: ToastPrimitive.Description.Props) {
    return (
        <ToastPrimitive.Description
            data-slot="toast-description"
            className={cn('tp:text-sm tp:text-muted-foreground', className)}
            {...props}
        />
    )
}

function ToastAction({
    className,
    render = <Button variant="outline" size="sm" />,
    ...props
}: ToastPrimitive.Action.Props) {
    return (
        <ToastPrimitive.Action
            data-slot="toast-action"
            render={render}
            className={cn('tp:shrink-0', className)}
            {...props}
        />
    )
}

function ToastClose({
    className,
    children,
    render = <Button variant="ghost" size="icon-sm" />,
    ...props
}: ToastPrimitive.Close.Props) {
    return (
        <ToastPrimitive.Close
            data-slot="toast-close"
            aria-label="Close toast"
            render={render}
            className={cn(
                'tp:relative tp:shrink-0 tp:text-muted-foreground tp:after:absolute tp:after:-inset-2 tp:after:content-[] tp:hover:text-foreground',
                className,
            )}
            {...props}
        >
            {children ?? <XIcon aria-hidden="true" />}
        </ToastPrimitive.Close>
    )
}

function ToastIcon({ type }: { type: string | undefined }) {
    let icon: React.ReactNode = null

    if (type === 'success') {
        icon = <CircleCheckIcon aria-hidden="true" />
    }

    if (type === 'info') {
        icon = <InfoIcon aria-hidden="true" />
    }

    if (type === 'warning') {
        icon = <TriangleAlertIcon aria-hidden="true" />
    }

    if (type === 'error') {
        icon = (
            <OctagonXIcon className="tp:text-destructive" aria-hidden="true" />
        )
    }

    if (type === 'loading') {
        icon = <Loader2Icon className="tp:animate-spin" aria-hidden="true" />
    }

    if (!icon) {
        return null
    }

    return (
        <span
            data-slot="toast-icon"
            className="tp:shrink-0 tp:[&_svg]:pointer-events-none tp:[&_svg:not([class*=size-])]:size-4"
        >
            {icon}
        </span>
    )
}

function ToastList() {
    const { toasts } = ToastPrimitive.useToastManager()

    return toasts.map(toastItem => (
        <Toast key={toastItem.id} toast={toastItem}>
            <ToastContent>
                <ToastIcon type={toastItem.type} />
                <div className="tp:flex tp:min-w-0 tp:flex-1 tp:flex-col tp:gap-1">
                    <ToastTitle />
                    <ToastDescription />
                </div>
                <ToastAction />
                <ToastClose />
            </ToastContent>
        </Toast>
    ))
}

function Toaster({
    children,
    toastManager = toast,
    ...props
}: ToastPrimitive.Provider.Props) {
    return (
        <ToastProvider toastManager={toastManager} {...props}>
            {children}
            <ToastPortal>
                <ToastViewport>
                    <ToastList />
                </ToastViewport>
            </ToastPortal>
        </ToastProvider>
    )
}

const createToastManager = ToastPrimitive.createToastManager
const useToastManager = ToastPrimitive.useToastManager

export {
    Toaster,
    Toast,
    ToastAction,
    ToastClose,
    ToastContent,
    ToastDescription,
    ToastPortal,
    ToastProvider,
    ToastTitle,
    ToastViewport,
    createToastManager,
    toast,
    useToastManager,
}
