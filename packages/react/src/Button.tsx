import type { ComponentProps } from 'react'
import { BUTTON, BUTTON_SIZES, BUTTONS, cx, LINK } from './looks.ts'

interface ButtonProps extends ComponentProps<'button'> {
    /** `main` is the one thing to do, and `danger` closes, cancels or uses real money. `link` is a word in a text. */
    look?: keyof typeof BUTTONS | 'link'
    /** `none` leaves the size to your `className`. */
    size?: keyof typeof BUTTON_SIZES
}

/** A button. It submits no form unless its `type` says so. */
export const Button = ({
    look = 'plain',
    size = 'normal',
    className = '',
    ...rest
}: ButtonProps) => (
    <button
        type="button"
        className={
            look === 'link'
                ? cx(LINK, className)
                : cx(
                      BUTTON,
                      BUTTONS[look],
                      BUTTON_SIZES[size],
                      'tp:disabled:opacity-60',
                      className,
                  )
        }
        {...rest}
    />
)

/** The × of a form or a dialog. `label` says what it closes. */
export const CloseButton = ({
    label,
    className = '',
    ...rest
}: { label: string } & ComponentProps<'button'>) => (
    <Button
        look="bare"
        size="none"
        aria-label={label}
        className={cx(
            'tp:-my-1 tp:-mr-2 tp:ml-auto tp:size-7.5 tp:flex-none tp:self-center tp:rounded-lg tp:pb-1 tp:text-[22px]/none tp:opacity-65 tp:hover:opacity-100',
            className,
        )}
        {...rest}
    >
        ×
    </Button>
)

/** The ⓘ that opens the details of something. `label` says of what. */
export const InfoButton = ({
    label,
    className = '',
    ...rest
}: { label: string } & ComponentProps<'button'>) => (
    <Button
        look="bare"
        size="none"
        title="Details"
        aria-label={`Details: ${label}`}
        aria-haspopup="dialog"
        className={cx(
            'tp:inline-grid tp:h-6.5 tp:w-7 tp:flex-none tp:place-items-center tp:rounded-md tp:opacity-65 tp:hover:opacity-100 tp:max-phone:h-8.5 tp:max-phone:w-9',
            className,
        )}
        {...rest}
    >
        <svg
            viewBox="0 0 16 16"
            aria-hidden="true"
            className="tp:size-4 tp:fill-none tp:stroke-current tp:stroke-[1.5] tp:[stroke-linecap:round]"
        >
            <circle cx="8" cy="8" r="6.5" />
            <path d="M8 7.3v3.6M8 4.9v.2" />
        </svg>
    </Button>
)
