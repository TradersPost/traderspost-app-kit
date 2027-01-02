// @vitest-environment jsdom
import { readdirSync } from 'node:fs'
import { cleanup, render } from '@testing-library/react'
import { type ComponentType, createElement, type ReactNode } from 'react'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'

type Parts = Record<string, ComponentType<Record<string, unknown>>>
/** One part, or several in each other from the outside in. What is in the last one is the word "Here". */
type Shown = string | (string | [name: string, props: object])[]

const on = { open: true }
/** Each file, and a use of it. */
const SHOWN: Record<string, Shown> = {
    accordion: [
        ['Accordion', { defaultValue: ['a'] }],
        ['AccordionItem', { value: 'a' }],
        'AccordionContent',
    ],
    alert: ['Alert', 'AlertTitle'],
    'alert-dialog': [
        ['AlertDialog', on],
        'AlertDialogContent',
        'AlertDialogTitle',
    ],
    'aspect-ratio': [['AspectRatio', { ratio: 2 }]],
    attachment: ['Attachment', 'AttachmentTitle'],
    avatar: ['Avatar', 'AvatarFallback'],
    badge: 'Badge',
    breadcrumb: [
        'Breadcrumb',
        'BreadcrumbList',
        'BreadcrumbItem',
        'BreadcrumbPage',
    ],
    bubble: ['Bubble', 'BubbleContent'],
    button: 'Button',
    'button-group': ['ButtonGroup', 'ButtonGroupText'],
    calendar: 'Calendar',
    card: ['Card', 'CardContent'],
    carousel: ['Carousel', 'CarouselContent', 'CarouselItem'],
    checkbox: 'Checkbox',
    collapsible: [['Collapsible', { defaultOpen: true }], 'CollapsibleContent'],
    combobox: [
        ['Combobox', { open: true, items: ['a'] }],
        'ComboboxContent',
        'ComboboxList',
        ['ComboboxItem', { value: 'a' }],
    ],
    command: ['Command', 'CommandList', 'CommandItem'],
    'context-menu': ['ContextMenu', 'ContextMenuTrigger'],
    dialog: [['Dialog', on], 'DialogContent', 'DialogTitle'],
    direction: [['DirectionProvider', { direction: 'rtl' }]],
    drawer: [['Drawer', on], 'DrawerContent', 'DrawerTitle'],
    'dropdown-menu': [
        ['DropdownMenu', on],
        'DropdownMenuContent',
        'DropdownMenuItem',
    ],
    empty: ['Empty', 'EmptyTitle'],
    field: ['Field', 'FieldLabel'],
    'hover-card': ['HoverCard', 'HoverCardTrigger'],
    input: 'Input',
    'input-group': ['InputGroup', 'InputGroupText'],
    'input-otp': 'InputOTP',
    item: ['Item', 'ItemTitle'],
    kbd: 'Kbd',
    label: 'Label',
    marker: ['Marker', 'MarkerContent'],
    menubar: ['Menubar', 'MenubarMenu', 'MenubarTrigger'],
    message: ['Message', 'MessageContent'],
    'message-scroller': [
        'MessageScrollerProvider',
        'MessageScroller',
        'MessageScrollerViewport',
        'MessageScrollerContent',
    ],
    'native-select': ['NativeSelect', 'NativeSelectOption'],
    'navigation-menu': [
        'NavigationMenu',
        'NavigationMenuList',
        'NavigationMenuItem',
        'NavigationMenuLink',
    ],
    pagination: ['Pagination', 'PaginationContent', 'PaginationItem'],
    popover: [['Popover', on], 'PopoverContent', 'PopoverTitle'],
    progress: [['Progress', { value: 40 }]],
    questionnaire: ['Questionnaire'],
    'radio-group': ['RadioGroup', ['RadioGroupItem', { value: 'a' }]],
    resizable: ['ResizablePanelGroup', 'ResizablePanel'],
    'scroll-area': 'ScrollArea',
    select: [['Select', on], 'SelectTrigger'],
    separator: 'Separator',
    sheet: [['Sheet', on], 'SheetContent', 'SheetTitle'],
    sidebar: ['SidebarProvider', 'Sidebar', 'SidebarContent'],
    skeleton: 'Skeleton',
    slider: 'Slider',
    spinner: 'Spinner',
    switch: 'Switch',
    table: ['Table', 'TableBody', 'TableRow', 'TableCell'],
    tabs: [
        ['Tabs', { value: 'a' }],
        ['TabsContent', { value: 'a' }],
    ],
    textarea: 'Textarea',
    toast: 'Toaster',
    toggle: 'Toggle',
    'toggle-group': ['ToggleGroup', ['ToggleGroupItem', { value: 'a' }]],
    tooltip: ['TooltipProvider', ['Tooltip', on], 'TooltipContent'],
    trace: ['Trace', 'TraceTitle'],
}
/** They are drawn by themselves, with nothing in them. */
const EMPTY =
    /^(Calendar|Checkbox|Input|InputOTP|Progress|RadioGroupItem|Separator|Skeleton|Slider|Spinner|Switch|Textarea|Toaster)$/

beforeAll(() => {
    // What jsdom does not have.
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    )
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    )
    vi.stubGlobal('matchMedia', () => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
    }))
    Element.prototype.scrollIntoView = () => {}
})
afterEach(cleanup)

const files = readdirSync(`${import.meta.dirname}/../src`)
    .filter(name => name.endsWith('.tsx'))
    .map(name => name.slice(0, -'.tsx'.length))

test('each component has a use here', () => {
    expect(Object.keys(SHOWN).sort()).toEqual(files.sort())
})

test.each(files)('%s is drawn', async file => {
    const parts = (await import(`../src/${file}.tsx`)) as Parts
    const shown = SHOWN[file]
    const names = typeof shown === 'string' ? [shown] : (shown ?? [])
    const drawn = names.reduceRight<ReactNode>((inside, one) => {
        const [name, props] = typeof one === 'string' ? [one, {}] : one
        const Part = parts[name]
        if (Part === undefined) {
            throw new Error(`${file} has no ${name}`)
        }

        return createElement(
            Part,
            { ...props, ...(name === 'InputOTP' && { maxLength: 4 }) },
            EMPTY.test(name) ? undefined : inside,
        )
    }, 'Here')
    render(drawn)

    const last = names.at(-1)
    if (EMPTY.test(String(typeof last === 'string' ? last : last?.[0]))) {
        // Besides the box that the test draws in.
        expect(document.body.querySelectorAll('*').length).toBeGreaterThan(1)
    } else {
        expect(document.body.textContent).toContain('Here')
    }
})
