import { Separator as SeparatorPrimitive } from '@base-ui/react/separator'
import { cn } from 'cn'

function Separator({
    className,
    orientation = 'horizontal',
    ...props
}: SeparatorPrimitive.Props) {
    return (
        <SeparatorPrimitive
            data-slot="separator"
            orientation={orientation}
            className={cn(
                'tp:shrink-0 tp:bg-border tp:data-horizontal:h-px tp:data-horizontal:w-full tp:data-vertical:w-px tp:data-vertical:self-stretch',
                className,
            )}
            {...props}
        />
    )
}

export { Separator }
