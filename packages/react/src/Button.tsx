import { Button as Plain } from '@traderspost/ui/button'
import { cn } from 'cn'
import { InfoIcon, XIcon } from 'lucide-react'
import type { ComponentProps } from 'react'
import { TOUCH } from './looks.ts'

type PlainProps = ComponentProps<typeof Plain>

/** Each as a variant of `@traderspost/ui/button`, with what a trading app has besides. */
const LOOKS = {
    plain: ['outline', ''],
    /** The one thing to do. */
    main: ['default', ''],
    /** What closes, cancels or uses real money. */
    danger: ['default', 'tp:bg-sell tp:text-white tp:hover:bg-sell/85'],
    buy: ['default', 'tp:bg-buy tp:text-white tp:hover:bg-buy/85'],
    sell: ['default', 'tp:bg-sell tp:text-white tp:hover:bg-sell/85'],
    /** Without a frame, for an icon or a row of a menu. */
    bare: ['ghost', ''],
    /** A word in a text. */
    link: [
        'link',
        'tp:inline tp:h-auto tp:border-0 tp:p-0 tp:text-[length:inherit] tp:leading-[inherit] tp:font-normal tp:whitespace-normal tp:text-link',
    ],
} as const satisfies Record<string, [PlainProps['variant'], string]>

const SIZES = {
    normal: ['default', TOUCH],
    /** In a row of a table or a bar. */
    small: ['sm', 'tp:max-phone:h-8 tp:max-phone:px-3'],
    /** At the end of a dialog or a form. */
    large: ['lg', 'tp:h-10 tp:px-3.5'],
    /** With a size of its own. */
    none: ['default', 'tp:h-auto tp:p-0'],
} as const satisfies Record<string, [PlainProps['size'], string]>

interface ButtonProps extends ComponentProps<'button'> {
    /** `main` is the one thing to do, and `danger` closes, cancels or uses real money. `link` is a word in a text. */
    look?: keyof typeof LOOKS
    /** `none` leaves the size to your `className`. */
    size?: keyof typeof SIZES
}

/** A button. It submits no form unless its `type` says so. */
export function Button({
    look = 'plain',
    size = 'normal',
    className,
    ...rest
}: ButtonProps) {
    const [variant, color] = LOOKS[look]
    const [height, room] = SIZES[size]

    return (
        <Plain
            variant={variant}
            size={height}
            className={cn(look !== 'link' && room, color, className)}
            {...rest}
        />
    )
}

/** The × of a form or a dialog. `label` says what it closes. */
export const CloseButton = ({
    label,
    className,
    ...rest
}: { label: string } & ComponentProps<'button'>) => (
    <Plain
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        className={cn(
            'tp:-my-1 tp:-mr-1.5 tp:ml-auto tp:self-center tp:text-muted-foreground tp:max-phone:size-9',
            className,
        )}
        {...rest}
    >
        <XIcon />
    </Plain>
)

/** The ⓘ that opens the details of something. `label` says of what. */
export const InfoButton = ({
    label,
    className,
    ...rest
}: { label: string } & ComponentProps<'button'>) => (
    <Plain
        variant="ghost"
        size="icon-sm"
        title="Details"
        aria-label={`Details: ${label}`}
        aria-haspopup="dialog"
        className={cn(
            'tp:text-muted-foreground tp:max-phone:size-9',
            className,
        )}
        {...rest}
    >
        <InfoIcon />
    </Plain>
)
