import * as React from 'react'
import { Avatar as AvatarPrimitive } from '@base-ui/react/avatar'
import { cn } from 'cn'

function Avatar({
    className,
    size = 'default',
    ...props
}: AvatarPrimitive.Root.Props & {
    size?: 'default' | 'sm' | 'lg'
}) {
    return (
        <AvatarPrimitive.Root
            data-slot="avatar"
            data-size={size}
            className={cn(
                'tp:group/avatar tp:relative tp:flex tp:size-8 tp:shrink-0 tp:rounded-full tp:select-none tp:after:absolute tp:after:inset-0 tp:after:rounded-full tp:after:border tp:after:border-border tp:after:mix-blend-darken tp:data-[size=lg]:size-10 tp:data-[size=sm]:size-6 tp:dark:after:mix-blend-lighten',
                className,
            )}
            {...props}
        />
    )
}

function AvatarImage({ className, ...props }: AvatarPrimitive.Image.Props) {
    return (
        <AvatarPrimitive.Image
            data-slot="avatar-image"
            className={cn(
                'tp:aspect-square tp:size-full tp:rounded-full tp:object-cover',
                className,
            )}
            {...props}
        />
    )
}

function AvatarFallback({
    className,
    ...props
}: AvatarPrimitive.Fallback.Props) {
    return (
        <AvatarPrimitive.Fallback
            data-slot="avatar-fallback"
            className={cn(
                'tp:flex tp:size-full tp:items-center tp:justify-center tp:rounded-full tp:bg-muted tp:text-sm tp:text-muted-foreground tp:group-data-[size=sm]/avatar:text-xs',
                className,
            )}
            {...props}
        />
    )
}

function AvatarBadge({ className, ...props }: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="avatar-badge"
            className={cn(
                'tp:absolute tp:right-0 tp:bottom-0 tp:z-10 tp:inline-flex tp:items-center tp:justify-center tp:rounded-full tp:bg-primary tp:text-primary-foreground tp:bg-blend-color tp:ring-2 tp:ring-background tp:select-none',
                'tp:group-data-[size=sm]/avatar:size-2 tp:group-data-[size=sm]/avatar:[&>svg]:hidden',
                'tp:group-data-[size=default]/avatar:size-2.5 tp:group-data-[size=default]/avatar:[&>svg]:size-2',
                'tp:group-data-[size=lg]/avatar:size-3 tp:group-data-[size=lg]/avatar:[&>svg]:size-2',
                className,
            )}
            {...props}
        />
    )
}

function AvatarGroup({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="avatar-group"
            className={cn(
                'tp:group/avatar-group tp:flex tp:-space-x-2 tp:*:data-[slot=avatar]:ring-2 tp:*:data-[slot=avatar]:ring-background',
                className,
            )}
            {...props}
        />
    )
}

function AvatarGroupCount({
    className,
    ...props
}: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="avatar-group-count"
            className={cn(
                'tp:relative tp:flex tp:size-8 tp:shrink-0 tp:items-center tp:justify-center tp:rounded-full tp:bg-muted tp:text-sm tp:text-muted-foreground tp:ring-2 tp:ring-background tp:group-has-data-[size=lg]/avatar-group:size-10 tp:group-has-data-[size=sm]/avatar-group:size-6 tp:[&>svg]:size-4 tp:group-has-data-[size=lg]/avatar-group:[&>svg]:size-5 tp:group-has-data-[size=sm]/avatar-group:[&>svg]:size-3',
                className,
            )}
            {...props}
        />
    )
}

export {
    Avatar,
    AvatarImage,
    AvatarFallback,
    AvatarGroup,
    AvatarGroupCount,
    AvatarBadge,
}
