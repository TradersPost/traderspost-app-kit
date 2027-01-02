import { type ComponentProps, type ReactNode, useId } from 'react'
import { cx, FIELD, HINT } from './looks.ts'

type Options = readonly (readonly [value: string, text: ReactNode])[]

/** A field below its name. */
const Field = ({
    label,
    children,
}: {
    label: ReactNode
    children: ReactNode
}) => (
    // biome-ignore lint/a11y/noLabelWithoutControl: the field is in `children`.
    <label className="tp:grid tp:gap-1 tp:text-muted-foreground">
        {label}
        {children}
    </label>
)

/** A number that is typed. It stays text, as a price is sent the way it was written. */
export const NumberField = ({
    label,
    className = '',
    ...input
}: { label: ReactNode } & ComponentProps<'input'>) => (
    <Field label={label}>
        <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            className={cx(FIELD, className)}
            {...input}
        />
    </Field>
)

export const SelectField = ({
    label,
    options,
    className = '',
    ...select
}: { label: ReactNode; options: Options } & ComponentProps<'select'>) => (
    <Field label={label}>
        <select
            className={cx(FIELD, 'tp-select tp:text-ellipsis', className)}
            {...select}
        >
            {options.map(([value, text]) => (
                <option key={value} value={value}>
                    {text}
                </option>
            ))}
        </select>
    </Field>
)

export const Check = ({
    label,
    className = '',
    ...input
}: { label: ReactNode } & ComponentProps<'input'>) => (
    <label
        className={cx(
            'tp:flex tp:cursor-pointer tp:items-center tp:gap-1.5 tp:text-muted-foreground',
            className,
        )}
    >
        <input
            type="checkbox"
            className="tp:m-0 tp:size-4 tp:flex-none tp:accent-primary"
            {...input}
        />
        {label}
    </label>
)

const PLAIN_OPTION =
    'tp:rounded-md tp:px-2.25 tp:py-1.25 tp:has-checked:bg-border tp:has-checked:text-foreground'

/** A few values beside each other, one of them on: the timeframe of a chart, live or paper, buy or sell. */
export function Segments({
    label,
    name,
    value,
    options,
    disabled = [],
    onChoose,
    className = 'tp:gap-0.5 tp:p-0',
    optionClass = PLAIN_OPTION,
}: {
    /** What is chosen, for a screen reader. */
    label: string
    /** Of the form field. The same one can be on a page twice. */
    name: string
    value: string
    options: Options
    /** The values that cannot be chosen now. */
    disabled?: string[]
    onChoose: (value: string) => void
    /** Instead of the space between them. */
    className?: string
    /** Instead of how one looks. */
    optionClass?: string
}) {
    // The browser lets only one of a name be on.
    const id = useId()

    return (
        <fieldset
            className={cx('tp:m-0 tp:flex tp:min-w-0 tp:border-0', className)}
        >
            <legend className={HINT}>{label}</legend>
            {options.map(([one, text]) => (
                <label
                    key={one}
                    data-value={one}
                    className={cx(
                        'tp:relative tp:cursor-pointer tp:text-center tp:whitespace-nowrap tp:not-has-checked:text-muted-foreground tp:hover:not-has-checked:text-foreground tp:has-checked:font-bold tp:has-focus-visible:outline-2 tp:has-focus-visible:outline-link tp:has-disabled:cursor-default tp:has-disabled:opacity-50',
                        optionClass,
                    )}
                >
                    <input
                        type="radio"
                        name={`${name}${id}`}
                        value={one}
                        checked={one === value}
                        disabled={disabled.includes(one)}
                        onChange={() => onChoose(one)}
                        className="tp:absolute tp:inset-0 tp:m-0 tp:cursor-[inherit] tp:opacity-0"
                    />
                    {text}
                </label>
            ))}
        </fieldset>
    )
}

/** Buy or sell, each in its color once it is chosen. */
export const SideChoice = ({
    value,
    options,
    onChoose,
}: {
    value: string
    options: Options
    onChoose: (side: string) => void
}) => (
    <Segments
        label="Side"
        name="side"
        value={value}
        options={options}
        onChoose={onChoose}
        className="tp:gap-1 tp:rounded-[10px] tp:bg-card tp:p-1"
        optionClass="tp:flex-1 tp:rounded-[7px] tp:p-2 tp:has-checked:text-white tp:data-[value=buy]:has-checked:bg-buy tp:data-[value=sell]:has-checked:bg-sell"
    />
)
