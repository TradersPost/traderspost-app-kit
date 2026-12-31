// Everything an app may use of this package. What is not here can change at any time.
export {
    backtest,
    backtestInPieces,
    INSTRUMENT,
    Run,
    type RunOptions,
    SETTINGS,
    type Step,
} from './run.ts'
export {
    type ChoiceInput,
    type Desk,
    defineStrategy,
    type Input,
    type Inputs,
    type InputValue,
    type NumberInput,
    type Strategy,
    type SwitchInput,
    type ValuesOf,
    valuesOf,
} from './strategy.ts'
export { bigger, type Clock, clockIn, minutes } from './time.ts'
export type * from './types.ts'
