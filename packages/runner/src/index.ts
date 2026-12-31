// Everything an app may use of this package. What is not here can change at any time.
export { TestedAnalytics, type TestedOptions } from './analytics.ts'
export {
    Backtest,
    type Plan,
    settingsOf,
    UnknownValueError,
} from './backtest.ts'
export {
    BarReader,
    type BarsWanted,
    feedFor,
    MOST_BARS,
    NoBarsError,
    TooManyBarsError,
} from './bars.ts'
