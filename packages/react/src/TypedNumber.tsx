import { type ReactNode, useState } from 'react'
import { NumberField } from './Field.tsx'

/** A number that counts as soon as it is one. What is typed stays as it is until the field is left. */
export function TypedNumber({
    label,
    value,
    min = -Infinity,
    max = Infinity,
    step,
    onValue,
}: {
    label: ReactNode
    value: number
    min?: number | undefined
    max?: number | undefined
    /** How far the arrow keys move it. */
    step?: number | undefined
    onValue: (value: number) => void
}) {
    const [typed, setTyped] = useState<string | null>(null)
    const fits = (text: string) =>
        text.trim() !== '' && Number(text) >= min && Number(text) <= max
    const by = step ?? (Number.isInteger(value) ? 1 : 0.1)

    return (
        <NumberField
            label={label}
            value={typed ?? String(value)}
            aria-invalid={(typed !== null && !fits(typed)) || undefined}
            onChange={({ target }) => {
                setTyped(target.value)
                if (fits(target.value)) {
                    onValue(Number(target.value))
                }
            }}
            onBlur={() => setTyped(null)}
            onKeyDown={event => {
                const way = { ArrowUp: 1, ArrowDown: -1 }[event.key]
                if (way === undefined) {
                    return
                }
                event.preventDefault()
                const next = Number((value + way * by).toPrecision(12))
                if (fits(String(next))) {
                    setTyped(null)
                    onValue(next)
                }
            }}
        />
    )
}
