// Orders without a question, for an app with large buttons. The question is asked once, when the person turns it on: for one symbol, in one
// account, up to a size. It is the only other way than a confirmation that anything is sent.

import {
    type Account,
    type AccountBook,
    accepted,
    type Capabilities,
    type HeldPosition,
    hasCode,
    type Instrument,
    idOf,
    isSameInstrument,
    isWorking,
    keyOfPosition,
    mayHaveBeenSent,
    NotSentError,
    RejectedError,
    Store,
} from '@traderspost/accounts'
import type {
    AssetClass,
    BrokerCapabilities,
    CreateOrderInput,
    Order,
    OrderSide,
    TradersPostClient,
} from '@traderspost/sdk'
import { floorText } from './rules.ts'

export type QuickAction = 'buy' | 'sell' | 'reverse' | 'flatten'

/**
 * Why it cannot be turned on, or why nothing new is opened now:
 * - `nothing`: there is no account
 * - `index`: an index cannot be traded
 * - `loading`: what the broker takes is not known yet
 * - `untraded`: the broker takes no market orders for this
 * - `not-allowed`: the person did not allow the app to trade here
 * - `disabled`: the account is turned off in TradersPost
 * - `untold`: the broker does not tell of changes, so what is held could be old
 * - `link`: changes do not arrive right now
 * - `reading`: what is held is not known, as it is still read or could not be read
 */
export type NoQuick =
    | 'nothing'
    | 'index'
    | 'loading'
    | 'untraded'
    | 'not-allowed'
    | 'disabled'
    | 'untold'
    | 'link'
    | 'reading'

/**
 * Why a button does nothing now:
 * - `off`: it is not turned on
 * - `busy`: the order before is not done yet
 * - `flattening`: it is getting out of everything
 * - `unclear`: it is not known what became of an order. It has to be turned on again
 * - `quantity`: that is no quantity
 * - `max`: the position would be larger than the person allowed
 * - `exits`: the stop loss or take profit would be for more than is left, and could open a new position. The other two buttons cancel them
 * - `locked`: new entries are locked for the account
 * - `no-short`: the broker does not sell short, so a long position cannot be turned around
 * - `flat`: there is nothing to reverse or to get out of
 */
export type NotQuick =
    | NoQuick
    | 'off'
    | 'busy'
    | 'flattening'
    | 'unclear'
    | 'quantity'
    | 'max'
    | 'exits'
    | 'locked'
    | 'no-short'
    | 'flat'

/** What became of a tap. */
export interface QuickEnd {
    action: QuickAction
    account: Account
    instrument: Instrument
    /**
     * - `done`: it was filled, or everything is closed
     * - `refused`: it did not go through. `error` says why
     * - `unclear`: no answer came. The broker may have it, so it is not sent again
     * - `open`: the broker has the order to close, and the position is still there
     */
    result: 'done' | 'refused' | 'unclear' | 'open'
    /** The order that was sent, as far as it is known. */
    order: Order | null
    error: unknown
    /** Whether the working orders in the symbol were canceled on the way, and with them a stop loss. */
    hasCanceled: boolean
    /** Whether a position to reverse was closed with an order of its own. When the result is `refused`, nothing is held anymore. */
    isClosed: boolean
}

/** What the person said yes to. */
export interface Armed {
    account: Account
    instrument: Instrument
    /** The largest position the buttons may lead to, long or short. */
    max: number
}

interface QuickOptions {
    client: TradersPostClient
    /** The buttons act in the account it follows. */
    book: AccountBook
    /** Read what the broker takes with `of` when something else is traded. */
    capabilities: Capabilities
    onEnd?: (end: QuickEnd) => void
}

/** How long getting out waits for the step before. Then it goes on: that it gets out matters more. */
const STEP_MS = 2_000
/** How long the stream has to tell of what was done. Then it is read once. */
const TOLD_MS = 5_000

/** The part of the coins that were bought a broker can keep as its fee. */
const MOST_COIN_FEE = 0.01

const signed = (position: HeldPosition | undefined): number =>
    position === undefined
        ? 0
        : Number(position.quantity) * (position.side === 'short' ? -1 : 1)
const isSame = (one: number, other: number) => Math.abs(one - other) < 1e-9

const hasFilled = ({ filledQuantity, status }: Order) =>
    Number(filledQuantity) > 0 || ['filled', 'executed'].includes(status)
const refusalOf = ({ rejectReason }: Order) =>
    new RejectedError(rejectReason ?? 'The broker did not fill the order.')

/** Whether something was done in time. */
const within = (work: Promise<void>, ms: number): Promise<boolean> =>
    new Promise(resolve => {
        const timer = setTimeout(() => resolve(false), ms)
        work.then(() => {
            clearTimeout(timer)
            resolve(true)
        })
    })

type Now = NonNullable<QuickTrader['now']>

export class QuickTrader extends Store {
    /** Null while it is off. */
    armed: Armed | null = null
    /** What is on its way, from the tap until the position shows it. */
    now: { action: QuickAction; step: 'sending' | 'filling' } | null = null
    isFlattening = false
    /** Whether an order may be at the broker that nobody knows of. Nothing new is opened until it is turned on again. */
    isUnclear = false
    #on: QuickOptions
    /** Ends when the last order is done. */
    #running: Promise<void> = Promise.resolve()

    constructor(options: QuickOptions) {
        super()
        this.#on = options
        options.book.onChange(() => this.#check())
    }

    /** Turned off with the account or the symbol it was turned on for. */
    #check(): void {
        const { armed } = this
        const { account, ticker } = this.#on.book
        if (
            armed !== null &&
            (armed.account !== account ||
                (ticker !== null &&
                    !isSameInstrument(ticker, armed.instrument)))
        ) {
            this.disarm()
        } else if (armed !== null) {
            this.changed()
        }
    }

    #can({ assetClass }: Instrument): BrokerCapabilities | null {
        const { book, capabilities } = this.#on

        return capabilities.known(book.account, assetClass)
    }

    /** Why it cannot be used for this in the account of the book, or null. */
    whyNotFor(instrument: Instrument): NoQuick | null {
        const { account, link } = this.#on.book
        if (account.id === undefined) {
            return 'nothing'
        }
        if (instrument.assetClass === 'index') {
            return 'index'
        }
        const can = this.#can(instrument)
        if (can === null) {
            return 'loading'
        }
        if (!can.supportedOrderTypes.includes('market')) {
            return 'untraded'
        }
        if (!account.canTrade) {
            return 'not-allowed'
        }
        if (!account.enabled) {
            return 'disabled'
        }
        if (link === 'unsupported') {
            return 'untold'
        }

        if (link !== 'live') {
            return 'link'
        }

        return this.#on.book.read === 'ready' ? null : 'reading'
    }

    /**
     * The person said yes: from now on a tap sends an order at once. Only call this when they did, after your app told them so, and never by
     * itself, as after a reload.
     */
    arm(instrument: Instrument, max: number): void {
        const why = this.whyNotFor(instrument)
        if (why !== null || !(max > 0)) {
            throw new NotSentError(`It cannot be turned on: ${why ?? 'max'}.`)
        }
        this.armed = { account: this.#on.book.account, instrument, max }
        this.now = null
        this.isUnclear = false
        this.changed()
    }

    /** Turns it off. What is on its way stays so. */
    disarm(): void {
        this.armed = null
        this.now = null
        this.changed()
    }

    /** What is held of the symbol. */
    get position(): HeldPosition | undefined {
        return this.armed === null
            ? undefined
            : this.#on.book.positions.get(keyOfPosition(this.armed.instrument))
    }

    /** The orders in the symbol that work, its exits too. */
    get working(): Order[] {
        const { armed } = this

        return armed === null ? [] : this.#workingIn(armed)
    }

    #workingIn({ instrument }: Armed): Order[] {
        const key = keyOfPosition(instrument)

        return [...this.#on.book.orders.values()].filter(
            order => isWorking(order) && keyOfPosition(order) === key,
        )
    }

    /** Why a button does nothing now, or null. */
    whyNot(action: QuickAction, quantity = '0'): NotQuick | null {
        const { armed } = this
        if (armed === null) {
            return 'off'
        }
        if (this.isFlattening) {
            return 'flattening'
        }
        if (action === 'flatten') {
            // Without a live connection too: that is when it is needed.
            return this.position === undefined &&
                this.working.length === 0 &&
                this.now === null &&
                !this.isUnclear &&
                this.#on.book.link === 'live' &&
                this.#on.book.read === 'ready'
                ? 'flat'
                : null
        }
        if (this.isUnclear) {
            return 'unclear'
        }
        if (this.now !== null) {
            return 'busy'
        }

        return (
            this.whyNotFor(armed.instrument) ??
            (action === 'reverse'
                ? this.#whyNotReverse(armed)
                : this.#whyNotEnter(armed, action, quantity))
        )
    }

    #isNetted(instrument: Instrument): boolean {
        return (
            this.#can(instrument)?.nettingAssetClasses.some(
                one => one === instrument.assetClass,
            ) === true
        )
    }

    #whyNotReverse({ instrument, max }: Armed): NotQuick | null {
        const { position } = this
        if (position === undefined) {
            return 'flat'
        }
        if (this.#on.book.account.isLocked) {
            return 'locked'
        }
        if (
            position.side === 'long' &&
            !this.#isNetted(instrument) &&
            this.#can(instrument)?.supportedShortOrderTypes.includes(
                'market',
            ) !== true
        ) {
            return 'no-short'
        }

        return Number(position.quantity) > max ? 'max' : null
    }

    /** How much the exits of the position would get out of. A stop loss and a take profit are for the same, as one ends the other. */
    #exitsFor(): number {
        const { position } = this
        const sums = { loss: 0, profit: 0 }
        for (const order of position === undefined
            ? []
            : this.#on.book.exitsOf(position)) {
            const isLoss =
                order.stopPrice !== null || order.type === 'trailing_stop'
            sums[isLoss ? 'loss' : 'profit'] +=
                Number(order.quantity) - Number(order.filledQuantity)
        }

        return Math.max(sums.loss, sums.profit)
    }

    /**
     * What a tap sends: the quantity, or all that is held where one order cannot turn a position around. A broker can take its fee out of the
     * coins, and what was bought is then a little less than what was asked for.
     */
    sizeOf(side: OrderSide, quantity: string): string {
        const { armed, position } = this
        const isAgainst =
            position !== undefined &&
            (position.side === 'long') === (side === 'sell')

        return armed !== null &&
            isAgainst &&
            !this.#isNetted(armed.instrument) &&
            Number(quantity) > Math.abs(Number(position.quantity))
            ? position.quantity.replace('-', '')
            : quantity
    }

    #whyNotEnter(
        { max }: Armed,
        side: OrderSide,
        text: string,
    ): NotQuick | null {
        const quantity = Number(this.sizeOf(side, text))
        if (!(quantity > 0)) {
            return 'quantity'
        }
        const held = signed(this.position)
        const next = held + (side === 'buy' ? quantity : -quantity)
        // What only makes the position smaller is always fine.
        const isSmaller = held * next >= 0 && Math.abs(next) < Math.abs(held)
        const isAgainst = side === (held > 0 ? 'sell' : 'buy') && held !== 0
        if (isAgainst && this.#exitsFor() > (isSmaller ? Math.abs(next) : 0)) {
            return 'exits'
        }
        if (isSmaller) {
            return null
        }

        return this.#on.book.account.isLocked
            ? 'locked'
            : Math.abs(next) > max
              ? 'max'
              : null
    }

    /** Sends a market order at once. `exits` are the prices of a take profit and a stop loss, for a broker that takes them with an order. */
    enter(
        side: OrderSide,
        quantity: string,
        exits: Pick<CreateOrderInput, 'takeProfit' | 'stopLoss'> = {},
    ): void {
        const { armed } = this
        if (armed === null || this.whyNot(side, quantity) !== null) {
            return
        }
        const body = {
            ...this.#marketOrder(armed, side, this.sizeOf(side, quantity)),
            ...exits,
        }
        this.#running = this.#run(armed, side, async () => body)
    }

    /**
     * Closes the position and opens the same the other way. The working orders in the symbol are canceled first. It is one market order where the
     * broker takes that, and otherwise two: the second one is only sent when the position is seen to be closed.
     */
    reverse(): void {
        const { armed, position } = this
        if (
            armed === null ||
            position === undefined ||
            this.whyNot('reverse') !== null
        ) {
            return
        }
        const held = signed(position)
        this.#running = this.#run(armed, 'reverse', async (end, now) => {
            if (this.#workingIn(armed).length > 0) {
                await this.#cancelAll(armed)
                end.hasCanceled = true
                const isGone = await this.#until(
                    () => this.#workingIn(armed).length === 0,
                    STEP_MS,
                )
                if (!isGone) {
                    throw new NotSentError(
                        'The orders in the symbol are not canceled yet, so the position was not reversed.',
                    )
                }
            }
            // The stop loss can have been filled meanwhile, and the order would then open twice the size.
            if (!isSame(this.#heldIn(armed), held)) {
                throw new NotSentError(
                    'Your position changed in the meantime, so it was not reversed.',
                )
            }

            const isInOne = this.#isNetted(armed.instrument)
            if (!isInOne && !(await this.#closeFirst(armed, end, now))) {
                return null
            }

            return this.#marketOrder(
                armed,
                held > 0 ? 'sell' : 'buy',
                floorText((isInOne ? 2 : 1) * Math.abs(held), 9),
            )
        })
    }

    /** Closes the position before the same is opened the other way. False when it is still there after a while: nothing is opened later by itself. */
    async #closeFirst(armed: Armed, end: QuickEnd, now: Now): Promise<boolean> {
        const { book } = this.#on
        const sent = await this.#close(armed)
        if (sent === null) {
            throw new NotSentError(
                'The broker has no position to close, so nothing was opened.',
            )
        }
        end.order = sent
        now.step = 'filling'
        this.changed()
        const latest = () => book.orders.get(sent.id ?? '') ?? sent
        // Another account in the book has positions of its own.
        const isStopped = () => this.armed !== armed || this.isFlattening
        const isFlat = () => !isStopped() && this.#isFlatIn(armed)
        const isRefused = () =>
            !isWorking(latest()) && !hasFilled(latest()) && !isFlat()
        const isOver = () => isStopped() || isFlat() || isRefused()
        if (!(await this.#until(isOver, TOLD_MS))) {
            await book.load()
        }
        end.order = latest()
        if (isStopped()) {
            throw new NotSentError(
                'It was stopped after the order to close was sent. Nothing was opened.',
            )
        }
        if (isRefused()) {
            throw refusalOf(latest())
        }
        end.isClosed = isFlat()
        now.step = 'sending'
        this.changed()

        return end.isClosed
    }

    #marketOrder(
        { instrument: { symbol, assetClass } }: Armed,
        side: OrderSide,
        quantity: string,
    ): CreateOrderInput {
        return {
            symbol,
            assetClass: assetClass as AssetClass,
            side,
            orderType: 'market',
            quantity,
        }
    }

    #heldIn({ instrument }: Armed): number {
        return signed(this.#on.book.positions.get(keyOfPosition(instrument)))
    }

    /** Nothing held, and that is known: after a read that failed the book is empty. */
    #isFlatIn(armed: Armed): boolean {
        return this.#on.book.read === 'ready' && this.#heldIn(armed) === 0
    }

    #ended(
        armed: Armed,
        action: QuickAction,
        parts: Partial<QuickEnd> = {},
    ): QuickEnd {
        const { account, instrument } = armed

        return {
            action,
            account,
            instrument,
            result: 'done',
            order: null,
            error: null,
            hasCanceled: false,
            isClosed: false,
            ...parts,
        }
    }

    /** Sends one order, once, and waits until the position shows it. Without one from `prepare` the position is still there. */
    async #run(
        armed: Armed,
        action: QuickAction,
        prepare: (end: QuickEnd, now: Now) => Promise<CreateOrderInput | null>,
    ): Promise<void> {
        const end = this.#ended(armed, action)
        const now: Now = { action, step: 'sending' }
        this.now = now
        this.changed()
        try {
            const body = await prepare(end, now)
            if (body === null) {
                end.result = 'open'
            } else {
                await this.#send(armed, body, end, now)
            }
        } catch (error) {
            this.#failed(end, error)
        }
        if (this.now === now) {
            this.now = null
        }
        this.#tell(end)
    }

    async #send(
        armed: Armed,
        body: CreateOrderInput,
        end: QuickEnd,
        now: Now,
    ): Promise<void> {
        const { client, book } = this.#on
        if (this.armed !== armed || this.isFlattening) {
            throw new NotSentError('Nothing was sent.')
        }
        const before = this.#heldIn(armed)
        const { order } = accepted(
            await client.orders.create({ id: idOf(armed.account), body }),
        )
        end.order = order
        if (book.account === armed.account) {
            book.sent(order)
            now.step = 'filling'
            this.changed()
            end.order = await this.#filled(armed, order, before, now)
        }
    }

    #failed(end: QuickEnd, error: unknown): void {
        end.error = error
        end.result = mayHaveBeenSent(error) ? 'unclear' : 'refused'
        if (end.result === 'unclear') {
            this.isUnclear = true
        }
        this.#on.book.load()
    }

    #tell(end: QuickEnd): void {
        this.changed()
        this.#on.onEnd?.(end)
    }

    /** The order when it is over and the position shows it. A market order can wait, as for a market that is closed. */
    async #filled(
        armed: Armed,
        sent: Order,
        before: number,
        now: Now,
    ): Promise<Order> {
        const { book } = this.#on
        const latest = () => book.orders.get(sent.id ?? '') ?? sent
        const isLeft = () => this.now !== now || book.account !== armed.account
        const isOver = () => isLeft() || !isWorking(latest())
        if (!(await this.#until(isOver, TOLD_MS))) {
            // Read once, in case it was not told. After that only a change says more.
            book.load()
            await this.#until(isOver)
        }
        const order = latest()
        if (isLeft()) {
            return order
        }
        if (!hasFilled(order)) {
            throw refusalOf(order)
        }
        const filled = Number(order.filledQuantity)
        const after =
            before +
            (filled || Number(order.quantity)) * (order.side === 'buy' ? 1 : -1)
        const fee =
            armed.instrument.assetClass === 'crypto' && order.side === 'buy'
                ? Math.abs(after - before) * MOST_COIN_FEE
                : 0
        const isShown = await this.#until(() => {
            const missing = after - this.#heldIn(armed)

            return (
                isLeft() ||
                isSame(missing, 0) ||
                (missing > 0 && missing <= fee)
            )
        }, STEP_MS)
        if (!isShown) {
            await book.load()
        }

        return order
    }

    async #cancelAll({
        account,
        instrument: { symbol, assetClass },
    }: Armed): Promise<void> {
        const { failed, unknownOrderIds, notAttemptedOrderIds, stopped } =
            await this.#on.client.orders.cancelAll(
                {
                    id: idOf(account),
                    symbols: symbol,
                    assetClasses: assetClass,
                },
                { timeout: TOLD_MS },
            )
        // A stop loss that went with its take profit cannot be canceled itself, so an error only counts for an order that still works.
        const { orders } = this.#on.book
        const isGone = (id: string) => {
            const order = orders.get(id)

            return order !== undefined && !isWorking(order)
        }
        const left = () => failed.find(({ orderId }) => !isGone(orderId))
        await this.#until(() => left() === undefined, STEP_MS)
        const first = left()
        if (first !== undefined) {
            throw new RejectedError(first.message)
        }
        if (stopped || unknownOrderIds.length + notAttemptedOrderIds.length) {
            throw new NotSentError('Not every order could be canceled.')
        }
    }

    /**
     * Gets out of the symbol: cancels its orders, and closes the position with a market order. It does not wait for a turn, and goes on when a
     * step fails or takes long.
     */
    async flatten(): Promise<void> {
        const { armed } = this
        const { book } = this.#on
        if (armed === null || this.whyNot('flatten') !== null) {
            return
        }
        const end = this.#ended(armed, 'flatten')
        this.isFlattening = true
        this.changed()
        // What was tapped before could be filled after the position was closed.
        const isDone = await within(this.#running, STEP_MS)
        /** Whether the broker can have more than is known here. */
        const mayHaveMore = () =>
            !isDone ||
            this.isUnclear ||
            book.link !== 'live' ||
            book.read !== 'ready' ||
            book.account !== armed.account
        let left: unknown = null
        if (mayHaveMore() || this.#workingIn(armed).length > 0) {
            try {
                await this.#cancelAll(armed)
                end.hasCanceled = true
                // Until then some brokers keep the shares for the exits.
                await this.#until(
                    () => this.#workingIn(armed).length === 0,
                    STEP_MS,
                )
            } catch (error) {
                left = error
            }
        }
        try {
            if (mayHaveMore() || this.#heldIn(armed) !== 0) {
                end.order = await this.#close(armed)
            }
            const isFlat = () =>
                book.account !== armed.account || this.#isFlatIn(armed)
            if (!(await this.#until(isFlat, TOLD_MS))) {
                await book.load()
            }
            if (!isFlat()) {
                end.result = 'open'
            } else if (left !== null) {
                // An order that still works can open a new position.
                end.error = left
                end.result = 'refused'
            }
        } catch (error) {
            this.#failed(end, error)
        }
        // It may still come, and then it is not closed.
        this.isUnclear ||= this.now?.step === 'sending'
        this.isFlattening = false
        if (book.link !== 'live') {
            book.load()
        }
        this.#tell(end)
    }

    /** The order that closes the position, or null when the broker has none. */
    async #close(armed: Armed): Promise<Order | null> {
        const { client, book } = this.#on
        const { symbol, assetClass } = armed.instrument
        try {
            const { order } = accepted(
                await client.positions.close({
                    id: idOf(armed.account),
                    symbol,
                    assetClass: assetClass as AssetClass,
                }),
            )
            if (book.account === armed.account) {
                book.sent(order)
            }

            return order
        } catch (error) {
            if (hasCode(error, 'position_not_found')) {
                return null
            }
            throw error
        }
    }

    /** Whether something is so, as soon as the book or this shows it, or false when it took too long. */
    #until(isSo: () => boolean, ms?: number): Promise<boolean> {
        return new Promise(resolve => {
            if (isSo()) {
                resolve(true)

                return
            }
            const look = () => {
                if (isSo()) {
                    done(true)
                }
            }
            const stops = [this.#on.book.onChange(look), this.onChange(look)]
            const timer =
                ms === undefined ? undefined : setTimeout(() => done(false), ms)
            const done = (is: boolean) => {
                clearTimeout(timer)
                for (const stop of stops) {
                    stop()
                }
                resolve(is)
            }
        })
    }
}
