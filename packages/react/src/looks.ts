// What several parts look like, as classes of Tailwind, for what `@traderspost/ui` has no component for.

/** On a phone a finger has to hit it. */
export const TOUCH = 'tp:max-phone:h-9'

/** A `Choice` in a bar, where a long name is cut off on a phone. */
export const BAR_CHOICE =
    'tp:flex-none tp:max-phone:max-w-29 tp:max-phone:[&>select]:h-8'

/** What makes money or loses it, by `data-way`. */
export const WAY = 'tp:data-[way=up]:text-up tp:data-[way=down]:text-down'

/** A dot before the words, in the color of `data-state`. */
export const DOT =
    "tp:before:mr-1.75 tp:before:inline-block tp:before:size-1.75 tp:before:rounded-full tp:before:bg-muted-foreground tp:before:align-[1px] tp:before:content-['']"

/** Only for a screen reader. */
export const HINT = 'tp:sr-only'

/** The first line of a dialog: its title, what is beside it, and the × at the end. */
export const HEADER = 'tp:flex tp:items-baseline tp:gap-3 tp:tabular-nums'
export const TITLE =
    'tp:text-[18px] tp:leading-[1.4] tp:font-bold tp:[overflow-wrap:anywhere]'
/** What a dialog is about: an order or a position, large. */
export const SUBJECT =
    'tp:mb-1 tp:text-[22px] tp:leading-[1.4] tp:font-bold tp:tracking-[-0.01em] tp:[overflow-wrap:anywhere]'
/** The head of a part of a dialog. */
export const PART =
    'tp:mx-0 tp:mt-4.5 tp:mb-1 tp:text-[13px] tp:font-bold tp:text-muted-foreground'
/** The buttons at the end of a dialog. */
export const ACTIONS = 'tp:mt-5 tp:flex tp:gap-2 tp:empty:hidden'
/** A row in a dialog: a thing, and what is to say of it. */
export const ROW =
    'tp:mt-1.5 tp:mb-0 tp:flex tp:w-full tp:items-baseline tp:justify-between tp:gap-4 tp:rounded-lg tp:border tp:border-solid tp:border-border tp:bg-card tp:px-2.5 tp:py-1.75 tp:tabular-nums'
/** With `ROW` on a `Button`, for one that opens something. */
export const ROW_BUTTON =
    'tp:h-auto tp:text-left tp:font-normal tp:whitespace-normal tp:hover:border-edge'
