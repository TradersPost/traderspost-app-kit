// Everything an app may use of this package. What is not here can change at any time.
export { type Curve, curveOf } from './curve.ts'
export {
    defineIndicator,
    type Indicator,
    type IndicatorLine,
    indicate,
} from './indicator.ts'
export {
    type Luck,
    type LuckOptions,
    luckOf,
    type Percentiles,
} from './luck.ts'
export {
    type Fall,
    type Measures,
    measuresOf,
    type Period,
    type TradeMeasures,
    tradeMeasuresOf,
} from './measures.ts'
export {
    backtestTogether,
    backtestTogetherInPieces,
    type Member,
    type PortfolioResult,
} from './portfolio.ts'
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
    type Asked,
    type Findings,
    type Goal,
    inspect,
    type Score,
    type SearchOptions,
    type Space,
    search,
    sizeOf,
    type Tried,
    type Values,
    type WalkForward,
    type Window,
    walkForward,
} from './search.ts'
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
export { bigger, type Clock, clockIn, insideOf, minutes } from './time.ts'
export type * from './types.ts'
