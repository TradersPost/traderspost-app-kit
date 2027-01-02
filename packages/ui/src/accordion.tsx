import { Accordion as AccordionPrimitive } from '@base-ui/react/accordion'
import { cn } from 'cn'
import { ChevronDownIcon, ChevronUpIcon } from 'lucide-react'

function Accordion({ className, ...props }: AccordionPrimitive.Root.Props) {
    return (
        <AccordionPrimitive.Root
            data-slot="accordion"
            className={cn('tp:flex tp:w-full tp:flex-col', className)}
            {...props}
        />
    )
}

function AccordionItem({ className, ...props }: AccordionPrimitive.Item.Props) {
    return (
        <AccordionPrimitive.Item
            data-slot="accordion-item"
            className={cn('tp:not-last:border-b', className)}
            {...props}
        />
    )
}

function AccordionTrigger({
    className,
    children,
    ...props
}: AccordionPrimitive.Trigger.Props) {
    return (
        <AccordionPrimitive.Header className="tp:flex">
            <AccordionPrimitive.Trigger
                data-slot="accordion-trigger"
                className={cn(
                    'tp:group/accordion-trigger tp:relative tp:flex tp:flex-1 tp:items-start tp:justify-between tp:rounded-lg tp:border tp:border-transparent tp:py-2.5 tp:text-left tp:text-sm tp:font-medium tp:transition-all tp:outline-none tp:hover:underline tp:focus-visible:border-ring tp:focus-visible:ring-3 tp:focus-visible:ring-ring/50 tp:focus-visible:after:border-ring tp:aria-disabled:pointer-events-none tp:aria-disabled:opacity-50 tp:**:data-[slot=accordion-trigger-icon]:ml-auto tp:**:data-[slot=accordion-trigger-icon]:size-4 tp:**:data-[slot=accordion-trigger-icon]:text-muted-foreground',
                    className,
                )}
                {...props}
            >
                {children}
                <ChevronDownIcon
                    data-slot="accordion-trigger-icon"
                    className="tp:pointer-events-none tp:shrink-0 tp:group-aria-expanded/accordion-trigger:hidden"
                />
                <ChevronUpIcon
                    data-slot="accordion-trigger-icon"
                    className="tp:pointer-events-none tp:hidden tp:shrink-0 tp:group-aria-expanded/accordion-trigger:inline"
                />
            </AccordionPrimitive.Trigger>
        </AccordionPrimitive.Header>
    )
}

function AccordionContent({
    className,
    children,
    ...props
}: AccordionPrimitive.Panel.Props) {
    return (
        <AccordionPrimitive.Panel
            data-slot="accordion-content"
            className="tp:overflow-hidden tp:text-sm tp:data-open:animate-accordion-down tp:data-closed:animate-accordion-up"
            {...props}
        >
            <div
                className={cn(
                    'tp:h-(--accordion-panel-height) tp:pt-0 tp:pb-2.5 tp:data-ending-style:h-0 tp:data-starting-style:h-0 tp:[&_a]:underline tp:[&_a]:underline-offset-3 tp:[&_a]:hover:text-foreground tp:[&_p:not(:last-child)]:mb-4',
                    className,
                )}
            >
                {children}
            </div>
        </AccordionPrimitive.Panel>
    )
}

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent }
