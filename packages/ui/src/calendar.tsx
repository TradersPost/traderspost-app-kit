'use client'

import * as React from 'react'
import { cn } from 'cn'
import {
    DayPicker,
    getDefaultClassNames,
    type DayButton,
    type Locale,
} from 'react-day-picker'

import { Button, buttonVariants } from './button.tsx'
import {
    ChevronLeftIcon,
    ChevronRightIcon,
    ChevronDownIcon,
} from 'lucide-react'

function Calendar({
    className,
    classNames,
    showOutsideDays = true,
    captionLayout = 'label',
    buttonVariant = 'ghost',
    locale,
    formatters,
    components,
    ...props
}: React.ComponentProps<typeof DayPicker> & {
    buttonVariant?: React.ComponentProps<typeof Button>['variant']
}) {
    const defaultClassNames = getDefaultClassNames()

    return (
        <DayPicker
            showOutsideDays={showOutsideDays}
            className={cn(
                'tp:group/calendar tp:bg-background tp:p-2 tp:[--cell-radius:var(--radius-md)] tp:[--cell-size:--spacing(7)] tp:in-data-[slot=card-content]:bg-transparent tp:in-data-[slot=popover-content]:bg-transparent',
                String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
                String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
                className,
            )}
            captionLayout={captionLayout}
            locale={locale}
            formatters={{
                formatMonthDropdown: date =>
                    date.toLocaleString(locale?.code, { month: 'short' }),
                ...formatters,
            }}
            classNames={{
                root: cn('tp:w-fit', defaultClassNames.root),
                months: cn(
                    'tp:relative tp:flex tp:flex-col tp:gap-4 tp:md:flex-row',
                    defaultClassNames.months,
                ),
                month: cn(
                    'tp:flex tp:w-full tp:flex-col tp:gap-4',
                    defaultClassNames.month,
                ),
                nav: cn(
                    'tp:absolute tp:inset-x-0 tp:top-0 tp:flex tp:w-full tp:items-center tp:justify-between tp:gap-1',
                    defaultClassNames.nav,
                ),
                button_previous: cn(
                    buttonVariants({ variant: buttonVariant }),
                    'tp:size-(--cell-size) tp:p-0 tp:select-none tp:aria-disabled:opacity-50',
                    defaultClassNames.button_previous,
                ),
                button_next: cn(
                    buttonVariants({ variant: buttonVariant }),
                    'tp:size-(--cell-size) tp:p-0 tp:select-none tp:aria-disabled:opacity-50',
                    defaultClassNames.button_next,
                ),
                month_caption: cn(
                    'tp:flex tp:h-(--cell-size) tp:w-full tp:items-center tp:justify-center tp:px-(--cell-size)',
                    defaultClassNames.month_caption,
                ),
                dropdowns: cn(
                    'tp:flex tp:h-(--cell-size) tp:w-full tp:items-center tp:justify-center tp:gap-1.5 tp:text-sm tp:font-medium',
                    defaultClassNames.dropdowns,
                ),
                dropdown_root: cn(
                    'tp:relative tp:rounded-(--cell-radius)',
                    defaultClassNames.dropdown_root,
                ),
                dropdown: cn(
                    'tp:absolute tp:inset-0 tp:bg-popover tp:opacity-0',
                    defaultClassNames.dropdown,
                ),
                caption_label: cn(
                    'tp:font-medium tp:select-none',
                    captionLayout === 'label'
                        ? 'tp:text-sm'
                        : 'tp:flex tp:items-center tp:gap-1 tp:rounded-(--cell-radius) tp:text-sm tp:[&>svg]:size-3.5 tp:[&>svg]:text-muted-foreground',
                    defaultClassNames.caption_label,
                ),
                month_grid: cn(
                    'tp:w-full tp:border-collapse',
                    defaultClassNames.month_grid,
                ),
                weekdays: cn('tp:flex', defaultClassNames.weekdays),
                weekday: cn(
                    'tp:flex-1 tp:rounded-(--cell-radius) tp:text-[0.8rem] tp:font-normal tp:text-muted-foreground tp:select-none',
                    defaultClassNames.weekday,
                ),
                week: cn('tp:mt-2 tp:flex tp:w-full', defaultClassNames.week),
                week_number_header: cn(
                    'tp:w-(--cell-size) tp:select-none',
                    defaultClassNames.week_number_header,
                ),
                week_number: cn(
                    'tp:text-[0.8rem] tp:text-muted-foreground tp:select-none',
                    defaultClassNames.week_number,
                ),
                day: cn(
                    'tp:group/day tp:relative tp:aspect-square tp:h-full tp:w-full tp:rounded-(--cell-radius) tp:p-0 tp:text-center tp:select-none tp:[&:last-child[data-selected=true]_button]:rounded-r-(--cell-radius)',
                    props.showWeekNumber
                        ? 'tp:[&:nth-child(2)[data-selected=true]_button]:rounded-l-(--cell-radius)'
                        : 'tp:[&:first-child[data-selected=true]_button]:rounded-l-(--cell-radius)',
                    defaultClassNames.day,
                ),
                range_start: cn(
                    'tp:relative tp:isolate tp:z-0 tp:rounded-l-(--cell-radius) tp:bg-muted tp:after:absolute tp:after:inset-y-0 tp:after:right-0 tp:after:w-4 tp:after:bg-muted',
                    defaultClassNames.range_start,
                ),
                range_middle: cn(
                    'tp:rounded-none',
                    defaultClassNames.range_middle,
                ),
                range_end: cn(
                    'tp:relative tp:isolate tp:z-0 tp:rounded-r-(--cell-radius) tp:bg-muted tp:after:absolute tp:after:inset-y-0 tp:after:left-0 tp:after:w-4 tp:after:bg-muted',
                    defaultClassNames.range_end,
                ),
                today: cn(
                    'tp:rounded-(--cell-radius) tp:bg-muted tp:text-foreground tp:data-[selected=true]:rounded-none',
                    defaultClassNames.today,
                ),
                outside: cn(
                    'tp:text-muted-foreground tp:aria-selected:text-muted-foreground',
                    defaultClassNames.outside,
                ),
                disabled: cn(
                    'tp:text-muted-foreground tp:opacity-50',
                    defaultClassNames.disabled,
                ),
                hidden: cn('tp:invisible', defaultClassNames.hidden),
                ...classNames,
            }}
            components={{
                Root: ({ className, rootRef, ...props }) => {
                    return (
                        <div
                            data-slot="calendar"
                            ref={rootRef}
                            className={cn(className)}
                            {...props}
                        />
                    )
                },
                Chevron: ({ className, orientation, ...props }) => {
                    if (orientation === 'left') {
                        return (
                            <ChevronLeftIcon
                                className={cn('tp:size-4', className)}
                                {...props}
                            />
                        )
                    }

                    if (orientation === 'right') {
                        return (
                            <ChevronRightIcon
                                className={cn('tp:size-4', className)}
                                {...props}
                            />
                        )
                    }

                    return (
                        <ChevronDownIcon
                            className={cn('tp:size-4', className)}
                            {...props}
                        />
                    )
                },
                DayButton: ({ ...props }) => (
                    <CalendarDayButton locale={locale} {...props} />
                ),
                WeekNumber: ({ children, ...props }) => {
                    return (
                        <td {...props}>
                            <div className="tp:flex tp:size-(--cell-size) tp:items-center tp:justify-center tp:text-center">
                                {children}
                            </div>
                        </td>
                    )
                },
                ...components,
            }}
            {...props}
        />
    )
}

function CalendarDayButton({
    className,
    day,
    modifiers,
    locale,
    ...props
}: React.ComponentProps<typeof DayButton> & { locale?: Partial<Locale> }) {
    const defaultClassNames = getDefaultClassNames()

    const ref = React.useRef<HTMLButtonElement>(null)
    React.useEffect(() => {
        if (modifiers.focused) ref.current?.focus()
    }, [modifiers.focused])

    return (
        <Button
            variant="ghost"
            size="icon"
            data-day={day.date.toLocaleDateString(locale?.code)}
            data-selected-single={
                modifiers.selected &&
                !modifiers.range_start &&
                !modifiers.range_end &&
                !modifiers.range_middle
            }
            data-range-start={modifiers.range_start}
            data-range-end={modifiers.range_end}
            data-range-middle={modifiers.range_middle}
            className={cn(
                'tp:relative tp:isolate tp:z-10 tp:flex tp:aspect-square tp:size-auto tp:w-full tp:min-w-(--cell-size) tp:flex-col tp:gap-1 tp:border-0 tp:leading-none tp:font-normal tp:group-data-[focused=true]/day:relative tp:group-data-[focused=true]/day:z-10 tp:group-data-[focused=true]/day:border-ring tp:group-data-[focused=true]/day:ring-[3px] tp:group-data-[focused=true]/day:ring-ring/50 tp:data-[range-end=true]:rounded-(--cell-radius) tp:data-[range-end=true]:rounded-r-(--cell-radius) tp:data-[range-end=true]:bg-primary tp:data-[range-end=true]:text-primary-foreground tp:data-[range-middle=true]:rounded-none tp:data-[range-middle=true]:bg-muted tp:data-[range-middle=true]:text-foreground tp:data-[range-start=true]:rounded-(--cell-radius) tp:data-[range-start=true]:rounded-l-(--cell-radius) tp:data-[range-start=true]:bg-primary tp:data-[range-start=true]:text-primary-foreground tp:data-[selected-single=true]:bg-primary tp:data-[selected-single=true]:text-primary-foreground tp:dark:hover:text-foreground tp:[&>span]:text-xs tp:[&>span]:opacity-70',
                defaultClassNames.day,
                className,
            )}
            {...props}
        />
    )
}

export { Calendar, CalendarDayButton }
