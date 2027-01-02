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
    finerOf,
    MOST_BARS,
} from './bars.ts'
export {
    Forward,
    type ForwardPlan,
    OtherRunError,
} from './forward.ts'
export { type Entry, type Journal, MemoryJournal } from './journal.ts'
export {
    type Performance,
    type PerformancePoint,
    performanceOf,
} from './performance.ts'
export { NoBarsError, TooManyBarsError } from './shelf.ts'
export {
    LiveMoneyError,
    type SentSignal,
    TargetError,
} from './signals.ts'
export { type BarStore, type KeptBars, PageBars } from './store.ts'
export { type Looking, Study } from './study.ts'
