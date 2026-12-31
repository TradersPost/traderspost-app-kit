// Everything an app may use of this package. What is not here can change at any time.
export { TestedAnalytics, type TestedOptions } from './analytics.ts'
export { UnknownValueError } from './asset.ts'
export {
    Backtest,
    type Plan,
    settingsOf,
} from './backtest.ts'
export {
    BarReader,
    type BarsWanted,
    feedFor,
    MOST_BARS,
    NoBarsError,
    TooManyBarsError,
} from './bars.ts'
export {
    Forward,
    type ForwardPlan,
    OtherRunError,
} from './forward.ts'
export { type Entry, type Journal, MemoryJournal } from './journal.ts'
export {
    LiveMoneyError,
    type SentSignal,
    TargetError,
} from './signals.ts'
