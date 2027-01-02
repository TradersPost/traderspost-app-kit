// What several parts look like, as classes of Tailwind. Each has all it needs, so that a page looks the same with a reset of its own and without.
// No two classes of one element may set the same thing: which of them wins is not up to their order here.

/** Joins classes. What is false or undefined is left out. */
export const cx = (...classes: (string | false | undefined)[]): string =>
    classes.filter(Boolean).join(' ')

const RING =
    'tp:focus-visible:outline-2 tp:focus-visible:outline-offset-1 tp:focus-visible:outline-solid tp:focus-visible:outline-link'

const CONTROL = `tp:box-border tp:m-0 tp:[font-family:inherit] tp:leading-[inherit] ${RING}`
const FRAME =
    'tp:border tp:border-solid tp:border-border tp:bg-card tp:text-foreground tp:hover:enabled:border-edge'

/** A field that is typed in or chosen from. Safari zooms in on one with smaller text than 16 pixels. */
export const FIELD = `${CONTROL} ${FRAME} tp:w-full tp:rounded-lg tp:py-1.75 tp:pl-2.5 tp:tabular-nums tp:placeholder:text-muted-foreground/80 tp:text-[length:inherit] tp:max-phone:text-[16px]`

/** A choice in a bar, as wide as its words. */
export const BAR_SELECT = `${CONTROL} ${FRAME} tp-select tp:w-auto tp:flex-none tp:rounded-md tp:py-0.75 tp:pl-2 tp:text-[length:inherit] tp:max-phone:max-w-29 tp:max-phone:py-1.5 tp:max-phone:text-[16px]`

const FILLED =
    'tp:border tp:border-solid tp:border-transparent tp:font-bold tp:text-white tp:hover:enabled:brightness-112'

export const BUTTONS = {
    plain: FRAME,
    /** The one thing to do. */
    main: `${FILLED} tp:bg-primary`,
    /** What closes, cancels or uses real money. */
    danger: `${FILLED} tp:bg-sell`,
    buy: `${FILLED} tp:bg-buy`,
    sell: `${FILLED} tp:bg-sell`,
    /** Without a frame, for an icon or a row of a menu. */
    bare: 'tp:border-0 tp:bg-transparent tp:text-inherit tp:hover:enabled:bg-border',
}
export const BUTTON_SIZES = {
    normal: 'tp:text-[length:inherit] tp:rounded-lg tp:px-2.5 tp:py-1.75',
    /** In a row of a table or a bar. */
    small: 'tp:text-[length:inherit] tp:rounded-md tp:px-2.5 tp:py-0.5 tp:max-phone:px-3 tp:max-phone:py-1.5',
    /** At the end of a dialog or a form. */
    large: 'tp:text-[length:inherit] tp:rounded-lg tp:px-3.5 tp:py-2.75',
    /** With a size of its own, also of the text. */
    none: 'tp:p-0',
}
export const BUTTON = `${CONTROL} tp:cursor-pointer tp:disabled:cursor-default`
/** A button that is a word in a text. */
export const LINK = `tp:m-0 tp:inline tp:cursor-pointer tp:border-0 tp:bg-transparent tp:p-0 tp:[font:inherit] tp:text-link tp:hover:underline ${RING}`

/** What makes money or loses it, by `data-way`. */
export const WAY = 'tp:data-[way=up]:text-up tp:data-[way=down]:text-down'

/** A dot before the words, in the color of `data-state`. */
export const DOT =
    "tp:before:mr-1.75 tp:before:inline-block tp:before:size-1.75 tp:before:rounded-full tp:before:bg-muted-foreground tp:before:align-[1px] tp:before:content-['']"

/** Only for a screen reader. */
export const HINT =
    'tp:absolute tp:size-px tp:overflow-hidden tp:[clip-path:inset(50%)]'

/** The first line of a dialog: its title, what is beside it, and the × at the end. */
export const HEADER = 'tp:flex tp:items-baseline tp:gap-3 tp:tabular-nums'
export const TITLE =
    'tp:m-0 tp:text-[18px] tp:font-bold tp:[overflow-wrap:anywhere]'
/** The head of a part of a dialog. */
export const PART =
    'tp:mx-0 tp:mt-4.5 tp:mb-1 tp:text-[13px] tp:font-bold tp:text-muted-foreground'
/** The buttons at the end of a dialog. */
export const ACTIONS = 'tp:mt-5 tp:flex tp:gap-2 tp:empty:hidden'
/** A row in a dialog that opens something. */
export const ROW =
    'tp:mx-0 tp:mt-1.5 tp:mb-0 tp:box-border tp:flex tp:w-full tp:items-baseline tp:justify-between tp:gap-4 tp:rounded-lg tp:border tp:border-solid tp:border-border tp:bg-card tp:px-2.5 tp:py-1.75 tp:text-left tp:[font-family:inherit] tp:text-[length:inherit] tp:leading-[inherit] tp:text-foreground tp:tabular-nums'
