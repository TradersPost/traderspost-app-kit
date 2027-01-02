import * as React from 'react'
import {
    MessageScroller as MessageScrollerPrimitive,
    useMessageScroller,
    useMessageScrollerScrollable,
    useMessageScrollerVisibility,
} from '@shadcn/react/message-scroller'
import { cn } from 'cn'

import { Button } from './button.tsx'
import { ArrowDownIcon } from 'lucide-react'

function MessageScrollerProvider(
    props: React.ComponentProps<typeof MessageScrollerPrimitive.Provider>,
) {
    return <MessageScrollerPrimitive.Provider {...props} />
}

function MessageScroller({
    className,
    ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Root>) {
    return (
        <MessageScrollerPrimitive.Root
            data-slot="message-scroller"
            className={cn(
                'tp:group/message-scroller tp:relative tp:flex tp:size-full tp:min-h-0 tp:flex-col tp:overflow-hidden',
                className,
            )}
            {...props}
        />
    )
}

function MessageScrollerViewport({
    className,
    ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Viewport>) {
    return (
        <MessageScrollerPrimitive.Viewport
            data-slot="message-scroller-viewport"
            className={cn(
                'tp:size-full tp:min-h-0 tp:min-w-0 tp:scroll-fade-b tp:scrollbar-thin tp:scrollbar-gutter-stable tp:overflow-y-auto tp:overscroll-contain tp:contain-content tp:data-autoscrolling:scrollbar-thumb-transparent tp:data-autoscrolling:scrollbar-track-transparent tp:data-pending-scroll:invisible',
                className,
            )}
            {...props}
        />
    )
}

function MessageScrollerContent({
    className,
    ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Content>) {
    return (
        <MessageScrollerPrimitive.Content
            data-slot="message-scroller-content"
            className={cn(
                'tp:flex tp:h-max tp:min-h-full tp:flex-col tp:gap-6',
                className,
            )}
            {...props}
        />
    )
}

function MessageScrollerItem({
    className,
    scrollAnchor = false,
    ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Item>) {
    return (
        <MessageScrollerPrimitive.Item
            data-slot="message-scroller-item"
            scrollAnchor={scrollAnchor}
            className={cn(
                'tp:min-w-0 tp:shrink-0 tp:[contain-intrinsic-size:auto_10rem] tp:[content-visibility:auto]',
                className,
            )}
            {...props}
        />
    )
}

function MessageScrollerButton({
    direction = 'end',
    className,
    children,
    render,
    variant = 'secondary',
    size = 'icon-sm',
    ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Button> &
    Pick<React.ComponentProps<typeof Button>, 'variant' | 'size'>) {
    return (
        <MessageScrollerPrimitive.Button
            data-slot="message-scroller-button"
            data-direction={direction}
            data-variant={variant}
            data-size={size}
            direction={direction}
            className={cn(
                'tp:absolute tp:inset-s-1/2 tp:-translate-x-1/2 tp:border-border tp:bg-background tp:text-foreground tp:transition-[translate,scale,opacity] tp:duration-200 tp:hover:bg-muted tp:hover:text-foreground tp:data-[active=false]:pointer-events-none tp:data-[active=false]:scale-95 tp:data-[active=false]:opacity-0 tp:data-[active=false]:duration-400 tp:data-[active=false]:ease-[cubic-bezier(0.7,0,0.84,0)] tp:data-[active=true]:translate-y-0 tp:data-[active=true]:scale-100 tp:data-[active=true]:opacity-100 tp:data-[active=true]:ease-[cubic-bezier(0.23,1,0.32,1)] tp:data-[direction=end]:bottom-4 tp:data-[direction=end]:data-[active=false]:translate-y-full tp:data-[direction=start]:top-4 tp:data-[direction=start]:data-[active=false]:-translate-y-full tp:rtl:translate-x-1/2 tp:data-[direction=start]:[&_svg]:rotate-180',
                className,
            )}
            render={render ?? <Button variant={variant} size={size} />}
            {...props}
        >
            {children ?? (
                <>
                    <ArrowDownIcon />
                    <span className="tp:sr-only">
                        {direction === 'end'
                            ? 'Scroll to end'
                            : 'Scroll to start'}
                    </span>
                </>
            )}
        </MessageScrollerPrimitive.Button>
    )
}

export {
    MessageScrollerProvider,
    MessageScroller,
    MessageScrollerViewport,
    MessageScrollerContent,
    MessageScrollerItem,
    MessageScrollerButton,
    useMessageScroller,
    useMessageScrollerScrollable,
    useMessageScrollerVisibility,
}
