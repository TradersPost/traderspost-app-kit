import type { Input, InputValue, Strategy } from '@traderspost/engine'
import type { Backtest } from '@traderspost/runner'
import { inputText } from '@traderspost/runner/text'
import { Check, SelectField } from './Field.tsx'
import { cx } from './looks.ts'
import { TypedNumber } from './TypedNumber.tsx'
import { useStore } from './use-store.ts'

/** Which strategy is tried, and what can be changed in it. The test runs again at each change. */
export function StrategyFields({
    test,
    strategies = [],
    className = '',
}: {
    test: Backtest
    /** Those to choose from. Without them only the inputs are shown. */
    strategies?: Strategy[]
    className?: string
}) {
    useStore(test)
    const { strategy } = test.plan
    const { inputs } = test

    return (
        <section
            aria-label="Strategy"
            className={cx('tp-test-fields', className)}
        >
            {strategies.length > 0 && (
                <SelectField
                    label="Strategy"
                    value={strategy.name}
                    options={strategies.map(
                        ({ name }) => [name, name] as const,
                    )}
                    onChange={({ target }) => {
                        const next = strategies.find(
                            ({ name }) => name === target.value,
                        )
                        if (next !== undefined) {
                            test.change({ strategy: next })
                        }
                    }}
                />
            )}
            {strategy.description !== undefined && (
                <p>{strategy.description}</p>
            )}
            {Object.entries(strategy.inputs ?? {}).map(([name, input]) => (
                <InputField
                    // Another strategy can have one with the same name.
                    key={`${strategy.name} ${name}`}
                    label={inputText(name, input)}
                    input={input}
                    value={inputs[name] ?? input.default}
                    onValue={value => test.setInput(name, value)}
                />
            ))}
        </section>
    )
}

function InputField({
    label,
    input,
    value,
    onValue,
}: {
    label: string
    input: Input
    value: InputValue
    onValue: (value: InputValue) => void
}) {
    switch (input.kind) {
        case 'number':
            return (
                <TypedNumber
                    label={label}
                    value={Number(value)}
                    min={input.min}
                    max={input.max}
                    step={input.step}
                    onValue={onValue}
                />
            )
        case 'choice':
            return (
                <SelectField
                    label={label}
                    value={String(value)}
                    options={input.choices.map(one => [one, one] as const)}
                    onChange={({ target }) => onValue(target.value)}
                />
            )
        case 'switch':
            return (
                <Check
                    label={label}
                    checked={value === true}
                    onChange={({ target }) => onValue(target.checked)}
                />
            )
    }
}
