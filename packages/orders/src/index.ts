// Everything an app may use of this package. What is not here can change at any time.
export { changeOf } from './change.ts'
export type { Asked, Confirmation, End } from './confirmation.ts'
export { Copier, type NoStart } from './copier.ts'
export { type CopySize, shouldHold } from './copy-rules.ts'
export type {
    CopyEvent,
    CopySettings,
    CopyTarget,
    Difference,
    NoCopy,
    NotCopied,
} from './copy-target.ts'
export { type GotOut, getOut } from './get-out.ts'
export {
    type NotNow,
    type PositionAction,
    PositionActions,
} from './position-actions.ts'
export {
    type Armed,
    type NoQuick,
    type NotQuick,
    type QuickAction,
    type QuickEnd,
    QuickTrader,
} from './quick.ts'
export * from './rules.ts'
export { Ticket, type TicketOptions, type Why } from './ticket.ts'
export { Trader } from './trader.ts'
export type {
    Found,
    Named,
    Sent,
    ShownOrder,
    ShownPosition,
    What,
} from './what.ts'
