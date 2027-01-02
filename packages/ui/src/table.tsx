import * as React from 'react'
import { cn } from 'cn'

function Table({ className, ...props }: React.ComponentProps<'table'>) {
    return (
        <div
            data-slot="table-container"
            className="tp:relative tp:w-full tp:overflow-x-auto"
        >
            <table
                data-slot="table"
                className={cn(
                    'tp:w-full tp:caption-bottom tp:text-sm',
                    className,
                )}
                {...props}
            />
        </div>
    )
}

function TableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
    return (
        <thead
            data-slot="table-header"
            className={cn('tp:[&_tr]:border-b', className)}
            {...props}
        />
    )
}

function TableBody({ className, ...props }: React.ComponentProps<'tbody'>) {
    return (
        <tbody
            data-slot="table-body"
            className={cn('tp:[&_tr:last-child]:border-0', className)}
            {...props}
        />
    )
}

function TableFooter({ className, ...props }: React.ComponentProps<'tfoot'>) {
    return (
        <tfoot
            data-slot="table-footer"
            className={cn(
                'tp:border-t tp:bg-muted/50 tp:font-medium tp:[&>tr]:last:border-b-0',
                className,
            )}
            {...props}
        />
    )
}

function TableRow({ className, ...props }: React.ComponentProps<'tr'>) {
    return (
        <tr
            data-slot="table-row"
            className={cn(
                'tp:border-b tp:transition-colors tp:hover:bg-muted/50 tp:has-aria-expanded:bg-muted/50 tp:data-[state=selected]:bg-muted',
                className,
            )}
            {...props}
        />
    )
}

function TableHead({ className, ...props }: React.ComponentProps<'th'>) {
    return (
        <th
            data-slot="table-head"
            className={cn(
                'tp:h-10 tp:px-2 tp:text-left tp:align-middle tp:font-medium tp:whitespace-nowrap tp:text-foreground tp:[&:has([role=checkbox])]:pr-0',
                className,
            )}
            {...props}
        />
    )
}

function TableCell({ className, ...props }: React.ComponentProps<'td'>) {
    return (
        <td
            data-slot="table-cell"
            className={cn(
                'tp:p-2 tp:align-middle tp:whitespace-nowrap tp:[&:has([role=checkbox])]:pr-0',
                className,
            )}
            {...props}
        />
    )
}

function TableCaption({
    className,
    ...props
}: React.ComponentProps<'caption'>) {
    return (
        <caption
            data-slot="table-caption"
            className={cn(
                'tp:mt-4 tp:text-sm tp:text-muted-foreground',
                className,
            )}
            {...props}
        />
    )
}

export {
    Table,
    TableHeader,
    TableBody,
    TableFooter,
    TableHead,
    TableRow,
    TableCell,
    TableCaption,
}
