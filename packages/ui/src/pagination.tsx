import * as React from 'react'
import { cn } from 'cn'

import { Button } from './button.tsx'
import {
    ChevronLeftIcon,
    ChevronRightIcon,
    MoreHorizontalIcon,
} from 'lucide-react'

function Pagination({ className, ...props }: React.ComponentProps<'nav'>) {
    return (
        <nav
            role="navigation"
            aria-label="pagination"
            data-slot="pagination"
            className={cn(
                'tp:mx-auto tp:flex tp:w-full tp:justify-center',
                className,
            )}
            {...props}
        />
    )
}

function PaginationContent({
    className,
    ...props
}: React.ComponentProps<'ul'>) {
    return (
        <ul
            data-slot="pagination-content"
            className={cn('tp:flex tp:items-center tp:gap-0.5', className)}
            {...props}
        />
    )
}

function PaginationItem({ ...props }: React.ComponentProps<'li'>) {
    return <li data-slot="pagination-item" {...props} />
}

type PaginationLinkProps = {
    isActive?: boolean
} & Pick<React.ComponentProps<typeof Button>, 'size'> &
    React.ComponentProps<'a'>

function PaginationLink({
    className,
    isActive,
    size = 'icon',
    ...props
}: PaginationLinkProps) {
    return (
        <Button
            variant={isActive ? 'outline' : 'ghost'}
            size={size}
            className={cn(className)}
            nativeButton={false}
            render={
                <a
                    aria-current={isActive ? 'page' : undefined}
                    data-slot="pagination-link"
                    data-active={isActive}
                    {...props}
                />
            }
        />
    )
}

function PaginationPrevious({
    className,
    text = 'Previous',
    ...props
}: React.ComponentProps<typeof PaginationLink> & { text?: string }) {
    return (
        <PaginationLink
            aria-label="Go to previous page"
            size="default"
            className={cn('tp:pl-1.5!', className)}
            {...props}
        >
            <ChevronLeftIcon data-icon="inline-start" />
            <span className="tp:hidden tp:sm:block">{text}</span>
        </PaginationLink>
    )
}

function PaginationNext({
    className,
    text = 'Next',
    ...props
}: React.ComponentProps<typeof PaginationLink> & { text?: string }) {
    return (
        <PaginationLink
            aria-label="Go to next page"
            size="default"
            className={cn('tp:pr-1.5!', className)}
            {...props}
        >
            <span className="tp:hidden tp:sm:block">{text}</span>
            <ChevronRightIcon data-icon="inline-end" />
        </PaginationLink>
    )
}

function PaginationEllipsis({
    className,
    ...props
}: React.ComponentProps<'span'>) {
    return (
        <span
            aria-hidden
            data-slot="pagination-ellipsis"
            className={cn(
                'tp:flex tp:size-8 tp:items-center tp:justify-center tp:[&_svg:not([class*=size-])]:size-4',
                className,
            )}
            {...props}
        >
            <MoreHorizontalIcon />
            <span className="tp:sr-only">More pages</span>
        </span>
    )
}

export {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious,
}
