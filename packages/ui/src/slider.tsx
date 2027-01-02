import { Slider as SliderPrimitive } from '@base-ui/react/slider'
import { cn } from 'cn'

function Slider({
    className,
    defaultValue,
    value,
    min = 0,
    max = 100,
    ...props
}: SliderPrimitive.Root.Props) {
    const _values = Array.isArray(value)
        ? value
        : Array.isArray(defaultValue)
          ? defaultValue
          : [min, max]

    return (
        <SliderPrimitive.Root
            className={cn(
                'tp:data-horizontal:w-full tp:data-vertical:h-full',
                className,
            )}
            data-slot="slider"
            defaultValue={defaultValue}
            value={value}
            min={min}
            max={max}
            thumbAlignment="edge"
            {...props}
        >
            <SliderPrimitive.Control className="tp:relative tp:flex tp:w-full tp:touch-none tp:items-center tp:select-none tp:data-disabled:opacity-50 tp:data-vertical:h-full tp:data-vertical:min-h-40 tp:data-vertical:w-auto tp:data-vertical:flex-col">
                <SliderPrimitive.Track
                    data-slot="slider-track"
                    className="tp:relative tp:grow tp:overflow-hidden tp:rounded-full tp:bg-muted tp:select-none tp:data-horizontal:h-1 tp:data-horizontal:w-full tp:data-vertical:h-full tp:data-vertical:w-1"
                >
                    <SliderPrimitive.Indicator
                        data-slot="slider-range"
                        className="tp:bg-primary tp:select-none tp:data-horizontal:h-full tp:data-vertical:w-full"
                    />
                </SliderPrimitive.Track>
                {Array.from({ length: _values.length }, (_, index) => (
                    <SliderPrimitive.Thumb
                        data-slot="slider-thumb"
                        key={index}
                        className="tp:relative tp:block tp:size-3 tp:shrink-0 tp:rounded-full tp:border tp:border-ring tp:bg-white tp:ring-ring/50 tp:transition-[color,box-shadow] tp:select-none tp:after:absolute tp:after:-inset-2 tp:hover:ring-3 tp:focus-visible:ring-3 tp:focus-visible:outline-hidden tp:active:ring-3 tp:disabled:pointer-events-none tp:disabled:opacity-50"
                    />
                ))}
            </SliderPrimitive.Control>
        </SliderPrimitive.Root>
    )
}

export { Slider }
