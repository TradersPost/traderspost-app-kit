// Everything an app may use of this package. What is not here can change at any time.
export {
    ACCOUNTS,
    type MockAccount,
    type StreamedAccount,
} from './accounts.ts'
export type { StartSignal, StartStrategy } from './automation.ts'
export type {
    MockBroker,
    MockOrder,
    MockPosition,
    StartOrder,
} from './broker.ts'
export type { Market, MockBar, Recording } from './market.ts'
export { SCENARIOS, type Scenario } from './scenarios.ts'
export { type Mock, type MockOptions, startMock } from './server.ts'
