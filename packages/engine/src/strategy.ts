import type {
    Bar,
    Instrument,
    Orders,
    Position,
    Settings,
    Trade,
} from './types.ts'

export interface NumberInput {
    kind: 'number'
    default: number
    label?: string
    min?: number
    max?: number
    step?: number
}

export interface ChoiceInput<Choice extends string = string> {
    kind: 'choice'
    default: Choice
    choices: readonly Choice[]
    label?: string
}

export interface SwitchInput {
    kind: 'switch'
    default: boolean
    label?: string
}

export type Input = NumberInput | ChoiceInput | SwitchInput
export type Inputs = Record<string, Input>
export type InputValue = number | string | boolean

type ValueOf<One extends Input> = One extends NumberInput
    ? number
    : One extends ChoiceInput<infer Choice>
      ? Choice
      : boolean

/** What a strategy gets for the inputs it asked for. */
export type ValuesOf<Asked extends Inputs> = {
    [Name in keyof Asked]: ValueOf<Asked[Name]>
}

/** What a strategy has at hand while it runs. There is no way to see a bar that has not come yet. `position`, `equity` and the others that are not a function change with every bar, so read them from the desk each time. */
export interface Desk<Values = Record<string, InputValue>> {
    readonly inputs: Values
    readonly instrument: Instrument
    readonly orders: Orders
    readonly position: Position
    /** What the account is worth now. */
    readonly equity: number
    /** How many bars there were before this one. */
    readonly index: number
    /** Those that are closed, the oldest first. */
    readonly trades: readonly Trade[]
    /** Those that are open, as if they were closed at the last price. */
    readonly open: readonly Trade[]
    /** The ids of the orders that wait. */
    readonly waiting: readonly string[]
    /** An older bar: `past(1)` is the one before. Undefined before the first. */
    past(count: number): Bar | undefined
    /** Draws a line with this name. `NaN` leaves a gap. */
    plot(name: string, value: number): void
}

export interface Strategy<Asked extends Inputs = Inputs> {
    name: string
    description?: string
    /** What somebody can change without changing the code. */
    inputs?: Asked
    /** What it is meant to run with. The one who runs it can say otherwise. */
    settings?: Partial<Settings>
    /** Called once for each run. Make the indicators here, and return what happens when a bar has closed. */
    start(desk: Desk<ValuesOf<Asked>>): (bar: Bar) => void
}

/** Gives a strategy its types. */
export const defineStrategy = <const Asked extends Inputs>(
    strategy: Strategy<Asked>,
): Strategy<Asked> => strategy

/** The values of a run: those that were chosen, and the default of the others. */
export function valuesOf(
    asked: Inputs = {},
    chosen: Record<string, InputValue> = {},
): Record<string, InputValue> {
    for (const name of Object.keys(chosen)) {
        if (!Object.hasOwn(asked, name)) {
            throw new Error(`The strategy has no input "${name}".`)
        }
    }

    return Object.fromEntries(
        Object.entries(asked).map(([name, input]) => {
            const value = chosen[name] ?? input.default
            const problem = problemOf(input, value)
            if (problem !== null) {
                throw new Error(`The input "${name}" ${problem}.`)
            }

            return [name, value]
        }),
    )
}

function problemOf(input: Input, value: InputValue): string | null {
    switch (input.kind) {
        case 'number': {
            const { min = -Infinity, max = Infinity } = input
            if (typeof value !== 'number' || !Number.isFinite(value)) {
                return 'has to be a number'
            }

            return value < min
                ? `has to be at least ${min}`
                : value > max
                  ? `has to be at most ${max}`
                  : null
        }
        case 'choice':
            return input.choices.some(choice => choice === value)
                ? null
                : `has to be one of ${input.choices.join(', ')}`
        case 'switch':
            return typeof value === 'boolean' ? null : 'has to be true or false'
    }
}
