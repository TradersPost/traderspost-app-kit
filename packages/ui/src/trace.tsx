import * as React from 'react'
import { cn } from 'cn'

import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from './collapsible.tsx'
import { ChevronRightIcon } from 'lucide-react'

function Trace({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="trace"
            className={cn(
                'tp:flex tp:w-full tp:min-w-0 tp:flex-col tp:gap-2 tp:*:has-[>[data-slot=trace-line]]:flex tp:*:has-[>[data-slot=trace-line]]:w-fit tp:*:has-[>[data-slot=trace-line]]:max-w-full tp:*:has-[>[data-slot=trace-line]]:min-w-0 tp:*:has-[>[data-slot=trace-line]]:rounded-md tp:*:has-[>[data-slot=trace-line]]:text-left tp:*:has-[>[data-slot=trace-line]]:outline-none tp:*:has-[>[data-slot=trace-line]]:focus-visible:ring-3 tp:*:has-[>[data-slot=trace-line]]:focus-visible:ring-ring/50',
                className,
            )}
            {...props}
        />
    )
}

function TraceLine({
    className,
    status,
    ...props
}: React.ComponentProps<'span'> & {
    status?: 'running' | 'error' | 'pending'
}) {
    return (
        <span
            data-slot="trace-line"
            data-status={status}
            className={cn(
                'tp:flex tp:w-fit tp:max-w-full tp:min-w-0 tp:items-center tp:gap-2 tp:text-sm tp:text-muted-foreground tp:transition-colors tp:in-[a,button]:cursor-pointer tp:in-[a:hover,button:hover]:text-foreground tp:data-[status=error]:text-destructive tp:data-[status=error]:in-[a:hover,button:hover]:text-destructive tp:data-[status=pending]:opacity-60 tp:data-[status=running]:*:data-[slot=trace-title]:shimmer',
                className,
            )}
            {...props}
        />
    )
}

function TraceIcon({ className, ...props }: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="trace-icon"
            aria-hidden="true"
            className={cn(
                'tp:flex tp:size-4 tp:shrink-0 tp:items-center tp:justify-center tp:[&_svg]:pointer-events-none tp:[&_svg:not([class*=size-])]:size-4 tp:[[data-slot=trace-title]~&]:-ml-1',
                className,
            )}
            {...props}
        />
    )
}

function TraceTitle({ className, ...props }: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="trace-title"
            className={cn(
                'tp:min-w-0 tp:truncate tp:motion-reduce:shimmer-none',
                className,
            )}
            {...props}
        />
    )
}

function TraceDescription({
    className,
    ...props
}: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="trace-description"
            className={cn(
                'tp:shrink-0 tp:text-muted-foreground/70 tp:tabular-nums',
                className,
            )}
            {...props}
        />
    )
}

function TraceCollapsible({
    className,
    ...props
}: Omit<React.ComponentProps<typeof Collapsible>, 'open'> &
    (
        | { open?: undefined }
        | {
              open: boolean
              onOpenChange: NonNullable<
                  React.ComponentProps<typeof Collapsible>['onOpenChange']
              >
          }
    )) {
    return (
        <Collapsible
            data-slot="trace-collapsible"
            className={cn(
                'tp:flex tp:w-full tp:min-w-0 tp:flex-col',
                className,
            )}
            {...props}
        />
    )
}

function TraceCollapsibleTrigger({
    className,
    children,
    ...props
}: React.ComponentProps<typeof CollapsibleTrigger>) {
    return (
        <CollapsibleTrigger
            data-slot="trace-collapsible-trigger"
            className={cn(
                'tp:group/trace-collapsible-trigger tp:flex tp:w-fit tp:max-w-full tp:min-w-0 tp:cursor-pointer tp:items-center tp:gap-1 tp:rounded-md tp:text-left tp:text-muted-foreground tp:transition-colors tp:outline-none tp:hover:text-foreground tp:focus-visible:ring-3 tp:focus-visible:ring-ring/50 tp:has-[[data-status=error]]:text-destructive',
                className,
            )}
            {...props}
        >
            {children}
            <TraceIcon className="tp:transition-transform tp:group-aria-expanded/trace-collapsible-trigger:rotate-90">
                <ChevronRightIcon />
            </TraceIcon>
        </CollapsibleTrigger>
    )
}

function TraceCollapsibleContent({
    className,
    children,
    ...props
}: React.ComponentProps<typeof CollapsibleContent>) {
    return (
        <CollapsibleContent
            data-slot="trace-collapsible-content"
            className="tp:h-(--collapsible-panel-height) tp:min-w-0 tp:overflow-hidden tp:transition-[height] tp:duration-200 tp:data-ending-style:h-0 tp:data-starting-style:h-0"
            {...props}
        >
            <div
                data-slot="trace-collapsible-content-inner"
                className={cn(
                    'tp:mt-2 tp:mb-1 tp:ml-[calc(--spacing(2)-1px)] tp:min-w-0 tp:border-l tp:pr-1 tp:pl-4 tp:leading-relaxed tp:wrap-break-word tp:text-muted-foreground',
                    className,
                )}
            >
                {children}
            </div>
        </CollapsibleContent>
    )
}

export {
    Trace,
    TraceLine,
    TraceIcon,
    TraceTitle,
    TraceDescription,
    TraceCollapsible,
    TraceCollapsibleTrigger,
    TraceCollapsibleContent,
}
