'use client'

import { Tabs as TabsPrimitive } from '@base-ui/react/tabs'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

function Tabs({
    className,
    orientation = 'horizontal',
    ...props
}: TabsPrimitive.Root.Props) {
    return (
        <TabsPrimitive.Root
            data-slot="tabs"
            data-orientation={orientation}
            className={cn(
                'tp:group/tabs tp:flex tp:gap-2 tp:data-horizontal:flex-col',
                className,
            )}
            {...props}
        />
    )
}

const tabsListVariants = cva(
    'tp:group/tabs-list tp:inline-flex tp:w-fit tp:items-center tp:justify-center tp:rounded-lg tp:p-[3px] tp:text-muted-foreground tp:group-data-horizontal/tabs:h-8 tp:group-data-vertical/tabs:h-fit tp:group-data-vertical/tabs:flex-col tp:data-[variant=line]:rounded-none',
    {
        variants: {
            variant: {
                default: 'tp:bg-muted',
                line: 'tp:gap-1 tp:bg-transparent',
            },
        },
        defaultVariants: {
            variant: 'default',
        },
    },
)

function TabsList({
    className,
    variant = 'default',
    ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
    return (
        <TabsPrimitive.List
            data-slot="tabs-list"
            data-variant={variant}
            className={cn(tabsListVariants({ variant }), className)}
            {...props}
        />
    )
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
    return (
        <TabsPrimitive.Tab
            data-slot="tabs-trigger"
            className={cn(
                'tp:relative tp:inline-flex tp:h-[calc(100%-1px)] tp:flex-1 tp:items-center tp:justify-center tp:gap-1.5 tp:rounded-md tp:border tp:border-transparent tp:px-1.5 tp:py-0.5 tp:text-sm tp:font-medium tp:whitespace-nowrap tp:text-foreground/60 tp:transition-all tp:group-data-vertical/tabs:w-full tp:group-data-vertical/tabs:justify-start tp:hover:text-foreground tp:focus-visible:border-ring tp:focus-visible:ring-[3px] tp:focus-visible:ring-ring/50 tp:focus-visible:outline-1 tp:focus-visible:outline-ring tp:disabled:pointer-events-none tp:disabled:opacity-50 tp:has-data-[icon=inline-end]:pr-1 tp:has-data-[icon=inline-start]:pl-1 tp:aria-disabled:pointer-events-none tp:aria-disabled:opacity-50 tp:dark:text-muted-foreground tp:dark:hover:text-foreground tp:group-data-[variant=default]/tabs-list:data-active:shadow-sm tp:group-data-[variant=line]/tabs-list:data-active:shadow-none tp:[&_svg]:pointer-events-none tp:[&_svg]:shrink-0 tp:[&_svg:not([class*=size-])]:size-4',
                'tp:group-data-[variant=line]/tabs-list:bg-transparent tp:group-data-[variant=line]/tabs-list:data-active:bg-transparent tp:dark:group-data-[variant=line]/tabs-list:data-active:border-transparent tp:dark:group-data-[variant=line]/tabs-list:data-active:bg-transparent',
                'tp:data-active:bg-background tp:data-active:text-foreground tp:dark:data-active:border-input tp:dark:data-active:bg-input/30 tp:dark:data-active:text-foreground',
                'tp:after:absolute tp:after:bg-foreground tp:after:opacity-0 tp:after:transition-opacity tp:group-data-horizontal/tabs:after:inset-x-0 tp:group-data-horizontal/tabs:after:bottom-[-5px] tp:group-data-horizontal/tabs:after:h-0.5 tp:group-data-vertical/tabs:after:inset-y-0 tp:group-data-vertical/tabs:after:-right-1 tp:group-data-vertical/tabs:after:w-0.5 tp:group-data-[variant=line]/tabs-list:data-active:after:opacity-100',
                className,
            )}
            {...props}
        />
    )
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
    return (
        <TabsPrimitive.Panel
            data-slot="tabs-content"
            className={cn('tp:flex-1 tp:text-sm tp:outline-none', className)}
            {...props}
        />
    )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }
