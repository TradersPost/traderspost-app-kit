import { Checkbox } from '@traderspost/ui/checkbox'
import { FieldLabel, Field as Plain } from '@traderspost/ui/field'
import { Input } from '@traderspost/ui/input'
import { NativeSelect, NativeSelectOption } from '@traderspost/ui/native-select'
import { toggleVariants } from '@traderspost/ui/toggle'
import { cn } from 'cn'
import { type ComponentProps, type ReactNode, useId } from 'react'
import { HINT, TOUCH } from './looks.ts'

type Options = readonly (readonly [value: string, text: ReactNode])[]

/** A field below its name. */
const Field = ({
    id,
    label,
    children,
}: {
    id: string
    label: ReactNode
    children: ReactNode
}) => (
    <Plain className="tp:gap-1.5">
        <FieldLabel
            htmlFor={id}
            className="tp:font-normal tp:text-muted-foreground"
        >
            {label}
        </FieldLabel>
        {children}
    </Plain>
)

/** A number that is typed. It stays text, as a price is sent the way it was written. */
export function NumberField({
    label,
    className,
    ...input
}: { label: ReactNode } & ComponentProps<'input'>) {
    const own = useId()
    const { id = own } = input

    return (
        <Field id={id} label={label}>
            <Input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                className={cn('tp:tabular-nums', TOUCH, className)}
                {...input}
                id={id}
            />
        </Field>
    )
}

/** A choice of the browser, as a phone has its own way to choose. `className` is that of the box around it. */
export const Choice = ({
    options,
    className,
    ...select
}: { options: Options } & Omit<
    ComponentProps<typeof NativeSelect>,
    'children'
>) => (
    <NativeSelect
        className={cn(
            // Safari zooms in on one with smaller text than 16 pixels.
            'tp:max-phone:[&>select]:text-[16px] tp:[&>select]:text-ellipsis',
            className,
        )}
        {...select}
    >
        {options.map(([value, text]) => (
            <NativeSelectOption key={value} value={value}>
                {text}
            </NativeSelectOption>
        ))}
    </NativeSelect>
)

export function SelectField({
    label,
    options,
    className,
    size: _,
    ...select
}: { label: ReactNode; options: Options } & ComponentProps<'select'>) {
    const own = useId()
    const { id = own } = select

    return (
        <Field id={id} label={label}>
            <Choice
                options={options}
                className={cn(
                    'tp:w-full tp:max-phone:[&>select]:h-9',
                    className,
                )}
                {...select}
                id={id}
            />
        </Field>
    )
}

interface CheckProps
    extends Omit<ComponentProps<typeof Checkbox>, 'onChange' | 'className'> {
    label: ReactNode
    className?: string
    /** With what is of use in the event of a field of the browser. */
    onChange?: (event: { target: { checked: boolean } }) => void
}

export const Check = ({ label, className, onChange, ...box }: CheckProps) => (
    <FieldLabel
        className={cn(
            'tp:cursor-pointer tp:items-center tp:font-normal tp:text-muted-foreground tp:has-data-checked:bg-transparent tp:dark:has-data-checked:bg-transparent',
            className,
        )}
    >
        {/* The line around a field is too faint for a box that is empty. */}
        <Checkbox
            className="tp:border-muted-foreground"
            {...box}
            onCheckedChange={checked => onChange?.({ target: { checked } })}
        />
        {label}
    </FieldLabel>
)

const PLAIN_OPTION =
    'tp:text-muted-foreground tp:has-checked:bg-accent tp:has-checked:text-accent-foreground'

/**
 * A few values beside each other, one of them on: the timeframe of a chart, live or paper, buy or sell. It looks as a toggle group of `@traderspost/ui`, but
 * one of them is always on, so they are radio buttons: a screen reader says which of how many, and a form gets the value.
 */
export function Segments({
    label,
    name,
    value,
    options,
    disabled = [],
    onChoose,
    className,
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
    /** As the space between them. */
    className?: string
    /** Of each of them. */
    optionClass?: string
}) {
    // The browser lets only one of a name be on.
    const id = useId()

    return (
        <fieldset
            className={cn(
                'tp:m-0 tp:flex tp:min-w-0 tp:gap-0.5 tp:border-0 tp:p-0',
                className,
            )}
        >
            <legend className={HINT}>{label}</legend>
            {options.map(([one, text]) => (
                <label
                    key={one}
                    data-value={one}
                    className={cn(
                        toggleVariants({ size: 'sm' }),
                        'tp:relative tp:cursor-pointer tp:has-focus-visible:ring-3 tp:has-focus-visible:ring-ring/50 tp:has-disabled:pointer-events-none tp:has-disabled:opacity-50 tp:max-phone:h-8',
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
        className="tp:gap-1 tp:rounded-lg tp:bg-muted tp:p-1"
        optionClass="tp:h-8 tp:flex-1 tp:text-[length:inherit] tp:font-semibold tp:text-muted-foreground tp:has-checked:text-white tp:data-[value=buy]:has-checked:bg-buy tp:data-[value=sell]:has-checked:bg-sell"
    />
)
