// What the rules, the questions and their answers are in English. Leave it out when your app has words of its own.

import {
    type Account,
    type HeldPosition,
    messageOf,
} from '@traderspost/accounts'
import {
    aboutText,
    amountText,
    durationText,
    EXIT_NAMES,
    FIELD_NAMES,
    fieldText,
    fieldValue,
    moneyText,
    orderText,
    plural,
    positionText,
    priceOrNone,
    priceText,
    profitText,
    signedText,
    typeOf,
    waitsFor,
    wayOf,
} from '@traderspost/accounts/text'
import type { CreateOrderInput, Order } from '@traderspost/sdk'
import type { Asked } from './confirmation.ts'
import type { NoStart } from './copier.ts'
import type { CopyEvent, NoCopy, NotCopied } from './copy-target.ts'
import type { GotOut } from './get-out.ts'
import type { PositionAction } from './position-actions.ts'
import type { NotQuick, QuickEnd } from './quick.ts'
import type { Ticket } from './ticket.ts'
import type { Found, Named, Sent, ShownOrder, What } from './what.ts'

export * from './form.ts'
export * from './menu.ts'
export * from './tap.ts'

/** Why nothing can be ordered, or empty. */
export function whyText(
    { why, error, instrument: { symbol } }: Ticket,
    { broker, mode }: Pick<Account, 'broker' | 'mode'>,
): string {
    switch (why) {
        case null:
        case 'nothing':
            return ''
        case 'loading':
            return 'Loading'
        case 'failed':
            return messageOf(error)
        case 'index':
            return 'An index cannot be traded.'
        case 'untraded':
            return `${broker} does not trade ${symbol} through TradersPost.`
        case 'not-allowed':
            return mode === 'live'
                ? 'This app may not trade with real money yet.'
                : 'This app may not trade in this account yet.'
        case 'disabled':
            return 'Enable this account in TradersPost to trade.'
        case 'locked':
            return 'New entries are locked for this account. You can still close positions.'
    }
}

/** Why the amount to risk gives no quantity, or empty. */
export function sizeText({
    summary: { sizeProblem },
    fields: { side },
    instrument: { symbol },
}: Ticket): string {
    switch (sizeProblem?.reason) {
        case undefined:
            return ''
        case 'amount':
            return 'Enter the amount as a number.'
        case 'loss':
            return 'Set a stop loss price to get the quantity.'
        case 'price':
            return 'Set the price of the order to get the quantity.'
        case 'worth':
            return `What a move of ${symbol} is worth is not known here. Enter the quantity instead.`
        case 'side':
            return sideText('loss', side)
        case 'small':
            return `The smallest order would lose about ${moneyText(sizeProblem.loses)}. Risk more, or move the stop loss closer.`
    }
}

const sideText = (exit: 'profit' | 'loss', side: string): string =>
    `The ${EXIT_NAMES[exit].toLowerCase()} has to be ${(exit === 'profit') === (side === 'buy') ? 'above' : 'below'} the price of the order.`

/** What is wrong with the order, or empty. A broker may take it all the same. */
export function warningText({
    summary: { wrongExits, tooMuch, buyingPower },
    fields: { side },
}: Ticket): string {
    return [
        ...wrongExits.map(exit => sideText(exit, side)),
        ...(tooMuch === null
            ? []
            : [
                  `This needs about ${moneyText(tooMuch)}, more than your buying power of ${signedText(buyingPower)}.`,
              ]),
    ].join(' ')
}

/** The sums under the form, by their names. */
export const sumsOf = ({
    summary: { value, buyingPower, rewardToRisk },
}: Ticket): [name: string, text: string][] => [
    ...(value === null
        ? []
        : [['Estimated value', moneyText(value)] satisfies [string, string]]),
    ...(buyingPower === null
        ? []
        : [
              ['Buying power', signedText(buyingPower)] satisfies [
                  string,
                  string,
              ],
          ]),
    ...(rewardToRisk === null
        ? []
        : [
              [
                  'Reward to risk',
                  `${rewardToRisk.toLocaleString(undefined, { maximumFractionDigits: 2 })} to 1`,
              ] satisfies [string, string],
          ]),
]

/** A quick action of a position, and why it is not there right now, or empty. */
export function actionText({
    kind,
    why,
    position,
}: PositionAction): [label: string, why: string] {
    const labels = {
        half: 'Close half',
        reverse: `Reverse to ${otherSide(position)}`,
        breakeven: 'Move stop loss to breakeven',
    }
    const reasons = {
        one: `${amountText(position.quantity)} cannot be split.`,
        locked: 'New entries are locked for this account.',
        'no-stop': 'This position has no stop loss order.',
        'many-stops': 'It has more than one stop loss.',
        'no-price': 'Its price is not known yet.',
        'not-past': 'The price has to be past your average price first.',
        there: 'Your stop loss is already there or better.',
        fixed: 'The broker does not take changes to this order now.',
    }

    return [labels[kind], why === null ? '' : reasons[why]]
}

const otherSide = ({ side }: HeldPosition) =>
    side === 'long' ? 'short' : 'long'

/** What an order does: which exit it is, or its type. */
export const nameOf = ({ order, exit }: ShownOrder): string =>
    exit === null ? typeOf(order) : EXIT_NAMES[exit]

/** A number to decide by. `note` is what it comes to, and `way` is `up` or `down` when it is good or bad. */
export interface Figure {
    name: string
    /** Null while it is on its way. */
    value: string | null
    note?: string
    way?: string
}

/** A detail by its name. With `before` it is a change. */
export interface Detail {
    name: string
    value: string
    before?: string
}

export interface Note {
    kind: 'stop' | 'warn'
    title: string
    texts: string[]
}

/** A question in words: what would happen, and what the button that sends it says. */
export interface Review {
    title: string
    /** What it is about. Undefined while that is on its way, and null when it is about several. */
    head: Order | HeldPosition | null | undefined
    /** The rest of it, in a line. Undefined while that is on its way. */
    about: string | undefined
    /** What matters most, large. */
    figures: Figure[]
    details: Detail[]
    /** The orders or positions, when there are several. */
    list: {
        one: Order | HeldPosition
        about: string
        /** Undefined for an order. */
        profit?: number | null
    }[]
    /** Of the button. */
    action: string
    /** What kind of thing it is, for a color. */
    tone: 'buy' | 'sell' | 'change' | 'danger'
    /** Something to choose before it is sent, or null. `chooseCancel` of the confirmation takes the answer. */
    choice: { label: string; isOn: boolean } | null
    /** What to read before it is sent, or how it ended. */
    notes: Note[]
}

type Said = Omit<Review, 'title' | 'tone' | 'choice' | 'notes'>

const TITLES: Record<What['kind'], string> = {
    order: 'Review your order',
    reduce: 'Close part of this position?',
    reverse: 'Reverse this position?',
    change: 'Change this order?',
    cancel: 'Cancel this order?',
    cancelAll: 'Cancel all open orders?',
    close: 'Close this position?',
    closeAll: 'Close all positions?',
}

const NOTHING: Said = {
    head: null,
    about: '',
    figures: [],
    details: [],
    list: [],
    action: '',
}

/** What to show of a question. While the broker is asked it has what is known without, so that a dialog can be as large from the start. */
export function reviewOf(asked: Asked): Review {
    const { what, found, end, step } = asked
    const isShown =
        step === 'checking' || (found !== null && end?.kind !== 'partly')

    return {
        ...(isShown ? saidOf(what, found) : NOTHING),
        title: TITLES[what.kind],
        tone:
            'body' in what
                ? what.body.side
                : what.kind === 'change'
                  ? 'change'
                  : 'danger',
        choice: choiceOf(asked),
        notes: notesOf(asked),
    }
}

/** Whether to cancel the exits of what is closed. */
function choiceOf({ what, step, cancelsExits }: Asked): Review['choice'] {
    const exits = exitsClosing(what)

    return exits.length === 0 || step === 'over'
        ? null
        : {
              label: `Cancel ${plural(exits.length, 'open order')} first`,
              isOn: cancelsExits,
          }
}

const exitsClosing = (what: What): Order[] =>
    what.kind === 'close' || what.kind === 'closeAll' ? what.exits : []

function saidOf(what: What, found: Found | null): Said {
    switch (what.kind) {
        case 'order':
        case 'reduce':
        case 'reverse':
            return newOrder(what, found)
        case 'change':
            return changedOrder(what)
        case 'cancel':
            return {
                ...NOTHING,
                head: what.order,
                about: waitingText(what),
                details:
                    Number(what.order.filledQuantity) > 0
                        ? [
                              {
                                  name: 'Already filled',
                                  value: `${amountText(what.order.filledQuantity)}, which stays`,
                              },
                          ]
                        : [],
                action: 'Cancel order',
            }
        case 'cancelAll':
            return {
                ...NOTHING,
                list: what.orders.map(shown => ({
                    one: shown.order,
                    about: aboutText(shown.order, nameOf(shown)),
                })),
                action: `Cancel ${plural(what.orders.length, 'order')}`,
            }
        case 'close':
            return {
                ...NOTHING,
                head: what.position,
                about: `Closes with a market order to ${what.position.side === 'short' ? 'buy' : 'sell'}`,
                figures: [
                    {
                        name: 'Average price',
                        value: priceOrNone(what.position.averageEntryPrice),
                    },
                    { name: 'Price now', value: priceOrNone(what.price) },
                    ...openProfit([what.profit]),
                ],
                action: 'Close position',
            }
        case 'closeAll':
            return {
                ...NOTHING,
                about:
                    what.positions.length === 0
                        ? ''
                        : 'Closes with market orders',
                figures:
                    what.positions.length < 2
                        ? []
                        : openProfit(what.positions.map(one => one.profit)),
                list: what.positions.map(({ position, profit }) => ({
                    one: position,
                    about: '',
                    profit,
                })),
                action: `Close ${plural(what.positions.length, 'position')}`,
            }
    }
}

/** Of all of them, unless that of one is not known. */
function openProfit(profits: (number | null)[]): Figure[] {
    if (profits.includes(null)) {
        return []
    }
    const sum = profits.reduce<number>((all, one) => all + (one ?? 0), 0)

    return [{ name: 'Open profit', value: profitText(sum), way: wayOf(sum) }]
}

function newOrder(
    what: Extract<What, { body: CreateOrderInput }>,
    found: Found | null,
): Said {
    const { body } = what
    const worth = what.kind === 'order' ? what.worth : undefined
    const order = found?.order
    const price = found?.estimated?.price ?? null
    const value = found?.estimated?.notional ?? null
    const isKnown = found !== null

    return {
        ...NOTHING,
        head: isKnown ? (order ?? null) : undefined,
        about: isKnown
            ? order == null
                ? ''
                : waitingText({ order, exit: null })
            : undefined,
        figures:
            order === null
                ? []
                : [
                      ...((order?.type ?? body.orderType) === 'market'
                          ? [
                                {
                                    name: 'Estimated price',
                                    value: isKnown ? priceOrNone(price) : null,
                                },
                            ]
                          : []),
                      {
                          name: 'Estimated value',
                          value: isKnown ? priceOrNone(value) : null,
                      },
                      ...(order === undefined
                          ? exitsIn(body, worth)
                          : order.legs.map(leg => legFigure(leg, worth))),
                  ],
        details:
            what.kind === 'order'
                ? []
                : [
                      { name: 'Open now', value: positionText(what.position) },
                      what.kind === 'reduce'
                          ? {
                                name: 'Stays open',
                                value: amountText(what.left),
                            }
                          : {
                                name: 'Open after',
                                value: positionText({
                                    ...what.position,
                                    side: otherSide(what.position),
                                }),
                            },
                  ],
        action:
            what.kind === 'reduce'
                ? `Close ${amountText(body.quantity ?? '')}`
                : what.kind === 'reverse'
                  ? `Reverse to ${otherSide(what.position)}`
                  : `Send ${body.side} order`,
    }
}

const exitFigure = (
    exit: 'profit' | 'loss',
    value: string,
    price: string | null,
    worth: (price: number) => number | null = () => null,
): Figure => {
    const profit = price === null ? null : worth(Number(price))

    return {
        name: EXIT_NAMES[exit],
        value,
        note: profit === null ? '' : profitText(profit),
        way: wayOf(profit),
    }
}

/** The exits of an order that was not sent yet, as its review will show them. */
const exitsIn = (
    { takeProfit, stopLoss }: CreateOrderInput,
    worth?: (price: number) => number | null,
): Figure[] =>
    (
        [
            ['profit', takeProfit?.limitPrice],
            ['loss', stopLoss?.stopPrice],
        ] as const
    ).flatMap(([exit, price]) =>
        price == null
            ? []
            : [exitFigure(exit, priceText(price), String(price), worth)],
    )

/** An exit that goes with an order. */
const legFigure = (
    leg: Order,
    worth?: (price: number) => number | null,
): Figure =>
    exitFigure(
        leg.stopPrice === null && leg.limitPrice !== null ? 'profit' : 'loss',
        waitsFor(leg),
        leg.stopPrice ?? leg.limitPrice,
        worth,
    )

function changedOrder(what: Extract<What, { kind: 'change' }>): Said {
    return {
        ...NOTHING,
        head: what.order,
        about: waitingText(what),
        details: changesIn(what),
        action: 'Change order',
    }
}

const changesIn = ({
    order,
    change,
}: Extract<What, { kind: 'change' }>): Required<Detail>[] =>
    (Object.entries(change) as [keyof typeof change, string][]).map(
        ([field, value]) => ({
            name: FIELD_NAMES[field],
            value: fieldText(field, value),
            before: fieldText(field, fieldValue(order, field)),
        }),
    )

/** What an order waits for, and how long. */
function waitingText(shown: ShownOrder): string {
    const at = waitsFor(shown.order)
    const name = nameOf(shown)

    return [
        at === '–' ? name : `${name} at ${at}`,
        durationText(shown.order),
    ].join(' · ')
}

function notesOf({ what, found, end, cancelsExits }: Asked): Note[] {
    switch (end?.kind) {
        case 'unchecked':
            return [
                {
                    kind: 'stop',
                    title: 'This could not be checked',
                    texts: [messageOf(end.error), 'Nothing was sent.'],
                },
            ]
        case 'refused':
            return [
                {
                    kind: 'stop',
                    title: 'This was not accepted',
                    texts: [messageOf(end.error)],
                },
            ]
        case 'unclear':
            return [
                {
                    kind: 'warn',
                    title: 'It is not clear if this went through',
                    texts: [
                        messageOf(end.error),
                        'The broker may have received it. Check your orders and positions before you try again.',
                    ],
                },
            ]
        case 'partly':
            return [
                {
                    kind: 'warn',
                    title: 'Not everything went through',
                    texts: [sentText(what, end.sent), ...problemsOf(end.sent)],
                },
            ]
    }
    if (found === null) {
        return []
    }
    const notes: Note[] = [
        {
            kind: 'stop',
            title: 'This cannot be sent',
            texts: [...found.blocked, ...emptyText(what)],
        },
        {
            kind: 'warn',
            title: 'Before you send it',
            texts: [...found.warnings, ...cautionsOf(what, cancelsExits)],
        },
    ]

    return notes.filter(({ texts }) => texts.length > 0)
}

const emptyText = (what: What): string[] =>
    what.kind === 'cancelAll' && what.orders.length === 0
        ? ['There are no open orders.']
        : what.kind === 'closeAll' && what.positions.length === 0
          ? ['There are no open positions.']
          : []

/** What becomes of the exits of a position that is not what it was. */
const cautionsOf = (what: What, cancelsExits: boolean): string[] =>
    what.kind === 'reduce'
        ? what.exits.map(
              order =>
                  `This order stays as it is, for more than is left: ${orderText(order)}. Change its quantity after.`,
          )
        : what.kind === 'reverse'
          ? what.exits.map(
                order =>
                    `This order stays open and would add to the new position: ${orderText(order)}. Cancel it first.`,
            )
          : closingText(exitsClosing(what), cancelsExits)

const closingText = (exits: Order[], cancelsExits: boolean): string[] =>
    exits.length === 0
        ? []
        : cancelsExits
          ? [`Canceled first: ${exits.map(orderText).join('; ')}.`]
          : [
                `Stays open: ${exits.map(orderText).join('; ')}.`,
                'With the position closed, an order that fills can open a new one. Some brokers refuse to close while these orders are open.',
            ]

/** What was done, in a line. */
export function sentText(what: What, { order, count, warnings }: Sent): string {
    switch (what.kind) {
        case 'order':
        case 'reduce':
        case 'reverse':
            return [
                order === null
                    ? 'Order sent.'
                    : `Order sent: ${orderText(order)}.`,
                ...warnings,
            ].join(' ')
        case 'change':
            return [
                `Change sent: ${changesIn(what)
                    .map(
                        ({ name, before, value }) =>
                            `${name}: ${before} to ${value}`,
                    )
                    .join(', ')}.`,
                ...warnings,
            ].join(' ')
        case 'cancel':
            return `Cancel sent: ${orderText(what.order)}.`
        case 'cancelAll':
            return `Cancel sent for ${plural(count, 'order')}.`
        case 'close':
            return `Closing order sent: ${positionText(what.position)}.`
        case 'closeAll':
            return `Closing orders sent for ${plural(count, 'position')}.`
    }
}

function problemsOf({ failed, unknown, notTried, isStopped }: Sent): string[] {
    const textOf = ({ name, orders }: Named) =>
        orders.length === 0 ? name : orders.map(orderText).join(' and ')
    const listOf = (all: Named[]) => all.map(textOf).join(', ')

    return [
        ...failed.map(
            one =>
                `${textOf(one)}: ${one.message}${one.mayHaveBeenSent ? ' Its order may have been sent.' : ''}`,
        ),
        ...(unknown.length > 0
            ? [`Not known for ${listOf(unknown)}: check before you try again.`]
            : []),
        ...(notTried.length > 0 ? [`Not tried: ${listOf(notTried)}.`] : []),
        ...(isStopped ? ['It stopped before the end.'] : []),
    ]
}

/** Why a button without a question does nothing now, or why such buttons cannot be turned on. Empty when they can. */
export function notQuickText(
    why: NotQuick | null,
    { broker, mode }: Pick<Account, 'broker' | 'mode'>,
    symbol: string,
): string {
    switch (why) {
        case null:
        case 'nothing':
            return ''
        case 'index':
            return 'An index cannot be traded.'
        case 'loading':
            return 'Loading'
        case 'untraded':
            return `${broker} takes no market orders for ${symbol} through TradersPost.`
        case 'not-allowed':
            return mode === 'live'
                ? 'This app may not trade with real money yet.'
                : 'This app may not trade in this account yet.'
        case 'disabled':
            return 'Enable this account in TradersPost to trade.'
        case 'untold':
            return `${broker} does not send changes live, so a tap could go by an old position.`
        case 'link':
            return 'Your account is not live right now.'
        case 'reading':
            return 'What is in your account is not known yet.'
        case 'off':
            return 'One-tap trading is off.'
        case 'busy':
            return 'Your last order is on its way.'
        case 'flattening':
            return 'Getting out of everything.'
        case 'unclear':
            return 'An order got no answer. Look at your position, then turn one-tap trading on again.'
        case 'quantity':
            return 'Enter a quantity.'
        case 'max':
            return 'That would be more than your largest position.'
        case 'exits':
            return 'Your stop loss and take profit would stay behind. Flatten or Reverse cancels them.'
        case 'locked':
            return 'New entries are locked for this account.'
        case 'no-short':
            return `${broker} does not sell ${symbol} short, so a long position cannot be reversed.`
        case 'flat':
            return `You have no position or orders in ${symbol}.`
    }
}

const DONE = { buy: 'Bought', sell: 'Sold', reverse: 'Reversed' } as const

/** What became of a tap, in a sentence or two. */
export function quickText({
    action,
    result,
    order,
    error,
    hasCanceled,
    isClosed,
    instrument: { symbol },
}: QuickEnd): string {
    const name = {
        buy: 'buy',
        sell: 'sell',
        reverse: 'reverse',
        flatten: 'flatten',
    }[action]
    const canceled = hasCanceled
        ? ` Your other orders in ${symbol} were canceled, with any stop loss.`
        : ''
    switch (result) {
        case 'done': {
            const price = order?.averageFillPrice ?? null
            const at = price === null ? '' : ` at ${priceText(Number(price))}`

            return action === 'flatten'
                ? `You are out of ${symbol}${at}.`
                : `${DONE[action]} ${amountText(order?.quantity ?? '')} ${symbol}${at}.`
        }
        case 'refused':
            return isClosed
                ? `Your position in ${symbol} is closed, but not reversed: ${messageOf(error)}${canceled}`
                : `Could not ${name}: ${messageOf(error)}${canceled}`
        case 'unclear':
            return isClosed
                ? `Your position in ${symbol} was closed, and no answer came to the order for the other side. The broker may have it, so it was not sent again. Check your position.${canceled}`
                : `No answer came to your ${name} order. The broker may have it, so it was not sent again. Check your position.${canceled}`
        case 'open':
            return `The order to close ${symbol} is at the broker, and your position does not show as closed yet. The market may be closed.${
                action === 'reverse' ? ' Nothing was opened the other way.' : ''
            }${canceled}`
    }
}

/** Why copying cannot be turned on, or empty. */
export function noStartText(
    why: NoStart | null,
    { broker }: Pick<Account, 'broker'>,
): string {
    switch (why) {
        case null:
            return ''
        case 'targets':
            return 'No account is ready to copy to.'
        case 'untold':
            return `${broker} does not send changes live, so this account cannot be copied.`
        case 'reading':
            return 'What is in the source account is not known yet.'
        case 'link':
            return 'The source account is not live right now.'
    }
}

/** Why an account gets nothing, or empty. */
export function noCopyText(
    why: NoCopy | null,
    { broker, mode }: Pick<Account, 'broker' | 'mode'>,
): string {
    switch (why) {
        case null:
            return ''
        case 'ratio':
            return 'Enter a size above 0.'
        case 'max':
            return 'Enter the largest position it may hold.'
        case 'not-allowed':
            return mode === 'live'
                ? 'This app may not trade with real money yet.'
                : 'This app may not trade in this account yet.'
        case 'disabled':
            return 'Enable this account in TradersPost to trade.'
        case 'untold':
            return `${broker} does not send changes live, so what is held could be old.`
        case 'reading':
            return 'What is in this account is not known yet.'
        case 'link':
            return 'This account is not live right now.'
    }
}

function notCopiedText(why: NotCopied | null, broker: string): string {
    switch (why) {
        case null:
            return ''
        case 'small':
            return 'Its part is less than the smallest quantity.'
        case 'max':
            return 'It is at its largest position.'
        case 'locked':
            return 'New entries are locked for this account.'
        case 'untraded':
            return `${broker} does not take this kind of order. It is copied when it fills.`
        case 'elsewhere':
            return `${broker} does not trade this kind of symbol.`
        case 'late':
            return 'Too much time had passed.'
        case 'link':
            return 'The account was not live.'
        case 'unclear':
            return 'An order before it got no answer. Check the account first.'
        case 'fixed':
            return `${broker} does not take this change.`
        case 'open':
            return 'The position before it is not closed yet.'
    }
}

/** What was done in an account, or was not, in a sentence or two. */
export function copyText({
    kind,
    symbol,
    order,
    source,
    why,
    error,
    account: { broker },
}: CopyEvent): string {
    const about = order ?? source
    const name = about === null ? symbol : orderText(about)
    switch (kind) {
        case 'sent':
            return `Sent: ${name}.`
        case 'changed':
            return `Changed: ${name}.`
        case 'canceled':
            return `Canceled: ${name}.`
        case 'closed':
            return `Closing ${symbol}.`
        case 'left':
            return `Not copied: ${name}. ${notCopiedText(why, broker)}`
        case 'refused':
            return `${name === '' ? 'Refused' : `Refused: ${name}`}. ${messageOf(error)}`
        case 'unclear':
            return `No answer came: ${name}. The broker may have it, so it was not sent again.`
    }
}

/** What was left when an account was closed. */
export function gotOutText({
    positions,
    orders,
    errors,
    isUnclear,
}: GotOut): string {
    const left = [
        ...(positions.length > 0 ? [plural(positions.length, 'position')] : []),
        ...(orders.length > 0 ? [plural(orders.length, 'order')] : []),
    ]
    if (left.length === 0) {
        return isUnclear
            ? 'It looks flat, and one answer is missing. Check the account.'
            : 'Flat: no positions and no orders.'
    }
    const [first] = errors
    const reason =
        first === undefined
            ? 'The market may be closed.'
            : `${messageOf(first)}${isUnclear ? ' The broker may have an order to close.' : ''}`

    return `Still open: ${left.join(' and ')}. ${reason}`
}
