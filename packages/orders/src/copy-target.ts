// One account that gets the orders of another account of the same person. What it does about a symbol it does one after the other.
//
// Three rules keep it safe. What gets out of a position in the source only gets out here: it never sends more than is held, so it opens nothing.
// What was sent and got no answer is never sent again. And nothing is sent from what may be old: without a live connection it only closes.

import {
    type Account,
    type AccountBook,
    accepted,
    type Capabilities,
    hasCode,
    idOf,
    isWorking,
    keyOfPosition,
    mayHaveBeenSent,
    NotSentError,
} from '@traderspost/accounts'
import type {
    AssetClass,
    BrokerCapabilities,
    CreateOrderInput,
    Order,
    TradersPostClient,
} from '@traderspost/sdk'
import {
    type CopySize,
    copyOf,
    decimalsFor,
    exitsOf,
    exitsWith,
    isAlone,
    isSameKind,
    marketOrder,
    partOf,
    pricesOf,
    quantityText,
    shouldHold,
} from './copy-rules.ts'
import { type GotOut, getOut } from './get-out.ts'
import { exact, isZero, Ledger, leftOf, signOf } from './ledger.ts'
import { until } from './until.ts'

export interface CopySettings extends CopySize {
    /** `orders` copies an order when it is placed, and its changes. `fills` sends a market order when it is filled. */
    how: 'orders' | 'fills'
}

/**
 * Why an account gets nothing:
 * - `ratio`, `max`: that is no size
 * - `not-allowed`: the person did not allow the app to trade here
 * - `disabled`: the account is turned off in TradersPost
 * - `untold`: the broker does not tell of changes, so what is held could be old
 * - `reading`: what is in the account is not known yet, or could not be read
 * - `link`: changes do not arrive right now
 */
export type NoCopy =
    'ratio' | 'max' | 'not-allowed' | 'disabled' | 'untold' | 'reading' | 'link'

/**
 * Why something of the source was not copied:
 * - `small`: its part is less than the smallest quantity
 * - `max`: the position is as large as it may be
 * - `locked`: new entries are locked for the account
 * - `untraded`: the broker does not take such an order for this
 * - `elsewhere`: the broker does not trade this kind of symbol at all
 * - `late`: it was told too late to be copied at the price of now
 * - `link`: the account was not live
 * - `unclear`: an order before got no answer, so nothing new is opened
 * - `fixed`: the broker does not take the change
 * - `open`: the position before is not closed yet
 */
export type NotCopied =
    | 'small'
    | 'max'
    | 'locked'
    | 'untraded'
    | 'elsewhere'
    | 'late'
    | 'link'
    | 'unclear'
    | 'fixed'
    | 'open'

/** Something that was done, or not. */
export interface CopyEvent {
    at: Date
    account: Account
    symbol: string
    /**
     * - `sent`, `changed`, `canceled`: the broker took it
     * - `closed`: the broker took the order that closes the position
     * - `left`: it was not copied. `why` says why
     * - `refused`: the broker said no. `error` says why
     * - `unclear`: no answer came. The broker may have it, and it is not sent again
     */
    kind:
        | 'sent'
        | 'changed'
        | 'canceled'
        | 'closed'
        | 'left'
        | 'refused'
        | 'unclear'
    /** The order in this account, as far as there is one. */
    order: Order | null
    /** The order in the source. */
    source: Order | null
    why: NotCopied | null
    error: unknown
}

/** What an account holds of a symbol, and what it should. Short is a negative number. */
export interface Difference {
    symbol: string
    assetClass: Order['assetClass']
    held: number
    should: number
}

/** An order that is sent at once, or some of one that was filled. */
export interface Shot {
    order: Order
    /** What the source held before it and holds after it. */
    before: number
    after: number
    /** Whether it is copied as it is placed, with the exits that came with it. */
    isWhole: boolean
    at: number
}

/** An order that waits for its price in the source, and its copy. */
interface Link {
    order: Order
    /** `left` is one that could not be copied: it is when it fills. `lost` is one of which it is not known. */
    state: 'waiting' | 'sent' | 'left' | 'lost' | 'over'
    copyId: string | null
    isExit: boolean
    /** What was asked for last. The same is not asked for twice. */
    tried: string
    /** What the source order was for then, and what the copy is for. */
    of: string
    quantity: number
    isCancelAsked: boolean
}

/** How long something has to last that can be gone the next moment, as when one of two exits was filled and the other is about to be canceled. */
const SETTLE_MS = 1_500
const FILLED_MS = 5_000
const LATE_MS = 10_000

interface Options {
    client: TradersPostClient
    capabilities: Capabilities
    source: Ledger
    book: AccountBook
    settings: CopySettings
    onEvent: (event: CopyEvent) => void
    onChange: () => void
}

const isTraded = (can: BrokerCapabilities, { assetClass }: Order): boolean =>
    can.assetClasses.some(one => one === assetClass)

export class CopyTarget {
    readonly book: AccountBook
    /** Only changed while copying is off. */
    settings: CopySettings
    isPaused = false
    isFlattening = false
    /** What is not in order, until the person has seen it. */
    problem: CopyEvent | null = null
    /** Whether an order may be at the broker that nobody knows of. Nothing new is opened until the person looked. */
    isUnclear = false
    /** What was left the last time everything was closed, or null. */
    gotOut: GotOut | null = null
    /** Whether what it holds is not what it should, and that lasts. */
    isOutOfStep = false
    #isOn = false
    #on: Options
    #ledger: Ledger
    #links = new Map<string, Link>()
    #shots = new Map<string, Shot[]>()
    /** The orders of the source that were copied as they were placed. */
    #shot = new Set<string>()
    /** The entries that were sent with their exits: the ID of each here, by that of the source order. */
    #entries = new Map<string, string>()
    /** The exits of those that are on their own again. */
    #apart = new Set<string>()
    /** The market orders that were sent, by symbol. */
    #market = new Map<string, Set<string>>()
    #running = new Map<string, Promise<void>>()
    /** Since when something is so. */
    #since = new Map<string, number>()
    #timers = new Set<ReturnType<typeof setTimeout>>()
    #stop: () => void

    constructor(options: Options) {
        this.#on = options
        this.book = options.book
        this.settings = options.settings
        this.#ledger = new Ledger(options.book, () => this.update())
        this.#stop = options.book.onChange(() => this.update())
    }

    get account(): Account {
        return this.book.account
    }

    /** Why it gets nothing, whatever the person does, or null. */
    get whyNot(): NoCopy | null {
        const { account, book, settings } = this
        if (!account.canTrade) {
            return 'not-allowed'
        }
        if (!account.enabled) {
            return 'disabled'
        }
        if (book.link === 'unsupported') {
            return 'untold'
        }
        if (!(settings.ratio > 0)) {
            return 'ratio'
        }
        if (!(settings.max > 0)) {
            return 'max'
        }
        if (book.read !== 'ready') {
            return 'reading'
        }

        return book.link === 'live' ? null : 'link'
    }

    get isCopying(): boolean {
        const { ratio, max } = this.settings

        return (
            this.#isOn &&
            this.#ledger.hasBegun &&
            !this.isPaused &&
            !this.isFlattening &&
            ratio > 0 &&
            max > 0
        )
    }

    /** Copies from now on. What works in both accounts already is taken for a copy, as after a reload. */
    turnOn(): void {
        this.#isOn = true
        this.gotOut = null
        if (!this.#ledger.hasBegun && this.whyNot === null) {
            this.#ledger.begin()
        }
        this.#pair()
        this.#wakeAll()
    }

    turnOff(): void {
        this.#isOn = false
        this.#shots.clear()
    }

    pause(): void {
        this.isPaused = true
        this.#shots.clear()
        this.#on.onChange()
    }

    /** The person looked at the account and goes on. */
    resume(): void {
        this.isPaused = false
        this.isUnclear = false
        this.problem = null
        this.gotOut = null
        if (this.#isOn) {
            this.turnOn()
        }
        this.#on.onChange()
    }

    /** Pairs what works in the source with the same here. */
    #pair(): void {
        if (this.settings.how === 'fills') {
            return
        }
        const taken = new Set(
            [...this.#links.values()].map(({ copyId }) => copyId),
        )
        for (const order of this.#on.source.book.working) {
            if (this.#links.has(order.id ?? '') || order.type === 'market') {
                continue
            }
            const copy = this.book.working.find(
                one => !taken.has(one.id) && isSameKind(one, order),
            )
            if (copy !== undefined) {
                taken.add(copy.id)
                const link = this.#link(order)
                link.state = 'sent'
                link.copyId = copy.id
                link.of = order.quantity
                link.quantity = Number(copy.quantity)
                link.isExit = this.#isExit(order)
                link.tried = this.#wanted(link, Number(copy.quantity))
            }
        }
    }

    #link(order: Order): Link {
        const link: Link = {
            order,
            state: 'waiting',
            copyId: null,
            isExit: false,
            tried: '',
            of: '',
            quantity: 0,
            isCancelAsked: false,
        }
        this.#links.set(order.id ?? '', link)

        return link
    }

    #isExit(order: Order): boolean {
        return (
            this.#on.source.book.isForAnother(order) ||
            this.#on.source.held(keyOfPosition(order)) * signOf(order) < 0
        )
    }

    /** An order of the source is new or changed. `shot` is what it comes to when it is copied with a market order. */
    saw({
        order,
        isFirst,
        filled,
        isLate,
        whole,
        shot,
    }: {
        order: Order
        isFirst: boolean
        filled: number
        /** Whether it was there before it could be told. */
        isLate: boolean
        whole: Shot
        shot: Shot | null
    }): void {
        const id = order.id ?? ''
        const replaced = this.#links.get(order.replaces ?? '')
        if (replaced !== undefined && order.replaces !== null) {
            // The broker works a new order in the place of the one before.
            this.#links.delete(order.replaces)
            this.#links.set(id, replaced)
            const entry = this.#entries.get(order.replaces)
            if (entry !== undefined) {
                this.#entries.set(id, entry)
            }
            if (this.#apart.has(order.replaces)) {
                this.#apart.add(id)
            }
        }
        const link = this.#links.get(id)
        if (link !== undefined) {
            link.order = order
        }
        if (!this.isCopying) {
            return
        }
        const isOver = !isWorking(order)
        const isOrder =
            this.settings.how === 'orders' && order.notional === null
        if (isFirst && isOrder && replaced === undefined) {
            if (isOver && filled === 0) {
                return
            }
            if (order.type === 'market' && !(isOver && isLate)) {
                this.#shot.add(id)
                this.#shoot(whole)

                return
            }
            if (!isOver && order.type !== 'market') {
                const made = this.#link(order)
                made.isExit = this.#isExit(order)
            }
        }
        if (shot !== null && !this.#isCovered(order)) {
            // Getting out late is better than staying in. Getting in is not.
            this.#shoot(isLate ? { ...shot, at: 0 } : shot)
        }
    }

    /** Whether what is filled of a source order is filled here by an order of its own. */
    #isCovered(order: Order): boolean {
        const id = order.id ?? ''
        const state = this.#links.get(id)?.state

        return (
            this.#shot.has(id) ||
            this.#entryOf(order) !== undefined ||
            state === 'sent' ||
            state === 'lost' ||
            state === 'over'
        )
    }

    /** The entry here that an exit was sent with. */
    #entryOf({ id, parentOrderId }: Order): string | undefined {
        return this.#apart.has(id ?? '')
            ? undefined
            : this.#entries.get(parentOrderId ?? '')
    }

    #shoot(shot: Shot): void {
        const key = keyOfPosition(shot.order)
        this.#shots.set(key, [...(this.#shots.get(key) ?? []), shot])
    }

    /** Something changed here or in the source. */
    update(): void {
        if (this.#isOn && !this.#ledger.hasBegun && this.whyNot === null) {
            this.turnOn()
        }
        this.#ledger.update(({ order }) => {
            if (order.status === 'rejected' && this.#isMine(order)) {
                this.#refused(order)
            }
        })
        this.isOutOfStep = this.#lasts('step', this.differences.length > 0)
        this.#wakeAll()
    }

    #isMine({ id }: Order): boolean {
        return (
            [...this.#links.values()].some(({ copyId }) => copyId === id) ||
            [...this.#market.values()].some(ids => ids.has(id ?? ''))
        )
    }

    /** The broker took it first, and then not. */
    #refused(order: Order): void {
        for (const link of this.#links.values()) {
            if (link.copyId === order.id) {
                link.state = link.isExit ? 'left' : 'lost'
                link.copyId = null
            }
        }
        this.#tell('refused', {
            order,
            error: new NotSentError(
                order.rejectReason ?? 'The broker rejected the order.',
            ),
        })
    }

    #wakeAll(): void {
        if (!this.isCopying) {
            return
        }
        const keys = new Set([
            ...this.#shots.keys(),
            ...[...this.#links.values()]
                .filter(({ state }) => state !== 'over')
                .map(({ order }) => keyOfPosition(order)),
        ])
        for (const key of keys) {
            this.#wake(key)
        }
    }

    #wake(key: string): void {
        if (this.#running.has(key)) {
            return
        }
        const work = this.#next(key)
        if (work !== null) {
            this.#lock(key, async () => {
                let next: (() => Promise<void>) | null = work
                while (next !== null) {
                    await next()
                    next = this.isCopying ? this.#next(key) : null
                }
            })
        }
    }

    /** One thing at a time for a symbol. */
    #lock(key: string, work: () => Promise<void>): Promise<void> {
        const running = work()
            .catch((error: unknown) => {
                console.error(error)
                this.#tell('refused', { error })
            })
            .finally(() => {
                this.#running.delete(key)
                this.#on.onChange()
                this.#wake(key)
            })
        this.#running.set(key, running)

        return running
    }

    /** What to do now about a symbol, or null. What gets out comes first. */
    #next(key: string): (() => Promise<void>) | null {
        if (!this.isCopying) {
            return null
        }
        const links = [...this.#links.values()].filter(
            ({ order, state }) =>
                state !== 'over' && keyOfPosition(order) === key,
        )
        const isSure = this.#ledger.isSure
        if (isSure) {
            for (const link of links) {
                if (this.#isLeftOver(link)) {
                    return () => this.#cancel(link)
                }
            }
        }
        const [shot, ...later] = this.#shots.get(key) ?? []
        if (shot !== undefined) {
            if (later.length > 0) {
                this.#shots.set(key, later)
            } else {
                this.#shots.delete(key)
            }

            return () => this.#fire(shot)
        }
        if (!isSure) {
            return null
        }
        // The stop loss first: a broker can keep the shares for the first exit only.
        const isStop = ({ order }: Link) => order.type !== 'limit'
        for (const link of links.sort(
            (one, other) => Number(isStop(other)) - Number(isStop(one)),
        )) {
            const work = this.#follow(link)
            if (work !== null) {
                return work
            }
        }

        return null
    }

    /** Whether something is so for a while. It is looked at again when the time is over. */
    #lasts(name: string, isSo: boolean): boolean {
        if (!isSo) {
            this.#since.delete(name)

            return false
        }
        const since = this.#since.get(name)
        if (since === undefined) {
            this.#since.set(name, Date.now())
            const timer = setTimeout(() => {
                this.#timers.delete(timer)
                this.update()
                this.#on.onChange()
                // A timer can be a moment early.
            }, SETTLE_MS + 50)
            this.#timers.add(timer)

            return false
        }

        return Date.now() - since >= SETTLE_MS
    }

    /** The copy as the broker has it, while it works. */
    #copyOf(link: Link): Order | null {
        const { order } = link
        const entry = this.#entryOf(order)
        if (link.copyId === null && entry !== undefined) {
            const leg = [...this.book.orders.values()].find(
                one => one.parentOrderId === entry && one.type === order.type,
            )
            if (leg !== undefined) {
                link.copyId = leg.id
                link.state = 'sent'
                link.quantity = Number(leg.quantity)
                link.tried = JSON.stringify([link.quantity, pricesOf(leg)])
            }
        }
        const copy = this.book.orders.get(link.copyId ?? '')

        return copy !== undefined && isWorking(copy) ? copy : null
    }

    /** Whether the copy has nothing to do any more. */
    #isLeftOver(link: Link): boolean {
        const { order, isExit } = link
        const copy = this.#copyOf(link)
        const name = `over ${order.id}`
        if (copy === null || link.isCancelAsked) {
            this.#since.delete(name)

            return false
        }
        const key = keyOfPosition(order)
        const way = signOf(order)
        const isFilled =
            ['filled', 'executed'].includes(order.status) || leftOf(order) <= 0
        if (isExit) {
            // One that waits for its entry goes with it.
            const isOut =
                isZero(this.#ledger.held(key)) && !this.book.isForAnother(copy)
            // When the source is out, its exits are gone, and this account may still need its own.
            const isTaken =
                !isWorking(order) &&
                !isFilled &&
                !isZero(this.#on.source.held(key))

            return this.#lasts(name, isOut || isTaken)
        }
        if (isWorking(order)) {
            return this.#lasts(name, false)
        }
        if (isFilled) {
            // The source got in and is out again: getting in now would leave this account alone with it.
            return this.#on.source.held(key) * way <= 0
        }

        // The order that takes its place can be told after it.
        return order.status === 'replaced' || order.replacedBy !== null
            ? this.#lasts(name, true)
            : true
    }

    async #cancel(link: Link): Promise<void> {
        const { copyId, order: source } = link
        const copy = this.book.orders.get(copyId ?? '')
        if (copyId === null || copy === undefined) {
            return
        }
        link.isCancelAsked = true
        try {
            await this.#on.client.orders.cancel({
                id: idOf(this.account),
                orderId: copyId,
            })
            this.#tell('canceled', { order: copy, source })
        } catch (error) {
            // It can have been filled meanwhile.
            const isOver = () =>
                !isWorking(this.book.orders.get(copyId) ?? copy)
            if (!(await until(this.book, isOver, SETTLE_MS))) {
                this.#failed(error, { order: copy, source })
            }

            return
        }
        const isGone = await until(
            this.book,
            () => this.#copyOf(link) === null,
            FILLED_MS,
        )
        if (isGone) {
            link.isCancelAsked = false
            link.copyId = null
            link.tried = ''
            link.state = isWorking(source) ? 'waiting' : 'over'
            this.#apart.add(source.id ?? '')
        }
    }

    #can(assetClass: Order['assetClass']): Promise<BrokerCapabilities> {
        return this.#on.capabilities.of(this.account, assetClass)
    }

    /** What the copy should be, as text to compare. */
    #wanted({ order }: Link, quantity: number): string {
        return JSON.stringify([quantity, pricesOf(order)])
    }

    /** How much of the position no market order is about to close. */
    #free(key: string, way: 1 | -1): number {
        const held = -way * this.#ledger.held(key)
        const closing = this.#ledger
            .working(key)
            .filter(one => one.type === 'market' && signOf(one) === way)
            .reduce((sum, one) => sum + leftOf(one), 0)

        return Math.max(0, exact(held - closing))
    }

    /** How much more may be held or ordered on one side. */
    #room(key: string, way: 1 | -1, except: string | null = null): number {
        const held = way * this.#ledger.held(key)
        const ordered =
            held < 0
                ? 0
                : this.#ledger
                      .working(key)
                      .filter(
                          one =>
                              one.id !== except &&
                              signOf(one) === way &&
                              !this.book.isForAnother(one),
                      )
                      .reduce((sum, one) => sum + leftOf(one), 0)

        return Math.max(0, exact(this.settings.max - held - ordered))
    }

    /** What to do so that the copy is what the source order is, or null. */
    #follow(link: Link): (() => Promise<void>) | null {
        const { order } = link
        const id = order.id ?? ''
        const { source, capabilities } = this.#on
        const copy = this.#copyOf(link)
        const entry = this.#entryOf(order)
        if (
            !isWorking(order) ||
            link.state === 'lost' ||
            link.state === 'left' ||
            link.isCancelAsked
        ) {
            return null
        }
        if (link.state === 'sent' && copy === null) {
            // It was filled, or the person canceled it here. Until it is told, nothing is known.
            if (this.book.orders.has(link.copyId ?? '')) {
                link.state = 'over'
            }

            return null
        }
        if (entry === undefined && source.book.isForAnother(order)) {
            return null
        }
        const can = capabilities.known(this.account, order.assetClass)
        if (can === null) {
            return async () => {
                try {
                    await this.#can(order.assetClass)
                } catch (error) {
                    link.state = 'left'
                    this.#tell('refused', { error, source: order })
                }
            }
        }
        if (!isTraded(can, order)) {
            link.state = 'left'
            this.#left(order, 'elsewhere')

            return null
        }
        if (copy === null) {
            const isEarly = isAlone(order, source.book)
            // One that is held waits for an entry that is not known.
            if (
                this.#lasts(`alone ${id}`, isEarly) !== isEarly ||
                order.status === 'held'
            ) {
                return null
            }
        }
        link.isExit ||= this.#isExit(order)
        if (entry !== undefined && copy === null) {
            return null
        }
        const quantity = link.isExit
            ? this.#exitQuantity(link, copy, can)
            : this.#entryQuantity(link, copy, can)
        if (quantity === null) {
            return null
        }
        const wanted = this.#wanted(link, quantity)
        if (wanted === link.tried) {
            this.#since.delete(`less ${id}`)

            return null
        }
        if (copy === null) {
            return () => this.#place(link, quantity, wanted, can)
        }
        const isSamePrice =
            wanted.slice(wanted.indexOf(',')) ===
            link.tried.slice(link.tried.indexOf(','))
        // The other exit can be about to go.
        const isLess =
            link.tried !== '' && isSamePrice && quantity < link.quantity
        if (this.#lasts(`less ${id}`, isLess) !== isLess) {
            return null
        }

        return () => this.#change(link, copy, quantity, wanted)
    }

    /** What an exit is for here, or null while there is nothing to get out of. */
    #exitQuantity(
        { order, quantity }: Link,
        copy: Order | null,
        can: BrokerCapabilities,
    ): number | null {
        const key = keyOfPosition(order)
        const free = this.#free(key, signOf(order))
        if (copy !== null && this.book.isForAnother(copy)) {
            return quantity
        }
        if (free === 0) {
            return null
        }
        const left = leftOf(order)
        const held = Math.abs(this.#on.source.held(key))
        const decimals = decimalsFor(can, order.assetClass, left)
        const part =
            left >= held
                ? free
                : Math.min(free, partOf(left, this.settings.ratio, decimals))

        return part === 0
            ? null
            : exact(part + Number(copy?.filledQuantity ?? 0))
    }

    #entryQuantity(
        link: Link,
        copy: Order | null,
        can: BrokerCapabilities,
    ): number | null {
        const { order } = link
        // Its room was taken when it was sent.
        if (link.of === order.quantity) {
            return copy === null ? null : link.quantity
        }
        link.of = order.quantity
        const part = partOf(
            leftOf(order),
            this.settings.ratio,
            decimalsFor(can, order.assetClass, leftOf(order)),
        )
        const room = this.#room(keyOfPosition(order), signOf(order), copy?.id)
        const why: NotCopied | null =
            part === 0
                ? 'small'
                : room === 0
                  ? 'max'
                  : this.isUnclear
                    ? 'unclear'
                    : this.account.isLocked
                      ? 'locked'
                      : null
        if (why !== null) {
            if (copy === null) {
                link.state = 'left'
            }
            this.#left(order, why)

            return copy === null ? null : link.quantity
        }

        return exact(Math.min(part, room) + Number(copy?.filledQuantity ?? 0))
    }

    async #place(
        link: Link,
        quantity: number,
        wanted: string,
        can: BrokerCapabilities,
    ): Promise<void> {
        const { order } = link
        link.tried = wanted
        link.quantity = quantity
        if (!can.supportedOrderTypes.includes(order.type)) {
            link.state = 'left'
            this.#left(order, 'untraded')

            return
        }
        const exits = link.isExit
            ? null
            : exitsWith(exitsOf(order, this.#on.source.book), can)
        link.state = 'sent'
        const copy = await this.#send(
            { ...copyOf(order, quantity, can), ...exits },
            order,
        )
        if (typeof copy === 'string') {
            // An exit that is not there gets out when that of the source is filled.
            link.state = copy === 'refused' && link.isExit ? 'left' : 'lost'

            return
        }
        link.copyId = copy.id
        if (exits !== null) {
            this.#attach(order, copy)
        }
    }

    /** The exits of an entry are here too, as they were sent with it. */
    #attach(order: Order, copy: Order): void {
        if (order.id !== null && copy.id !== null) {
            this.#entries.set(order.id, copy.id)
        }
    }

    async #change(
        link: Link,
        copy: Order,
        quantity: number,
        wanted: string,
    ): Promise<void> {
        const { order } = link
        link.tried = wanted
        const all = { ...pricesOf(order), quantity: quantityText(quantity) }
        const now: Record<string, unknown> = {
            ...pricesOf(copy),
            quantity: copy.quantity,
        }
        const change = Object.fromEntries(
            Object.entries(all).filter(
                ([name, value]) => Number(now[name]) !== Number(value),
            ),
        )
        const fields = Object.keys(change)
        if (fields.length === 0) {
            link.quantity = quantity

            return
        }
        const editable: string[] = this.#on.capabilities.editable(
            this.account,
            copy,
        )
        if (!fields.every(field => editable.includes(field))) {
            if (copy.parentOrderId !== null || copy.legs.length > 0) {
                // Without it the other exit could go too.
                this.#left(order, 'fixed')

                return
            }
            await this.#cancel(link)
            link.of = ''

            return
        }
        try {
            const result = accepted(
                await this.#on.client.orders.modify({
                    id: idOf(this.account),
                    orderId: copy.id ?? '',
                    body: change,
                }),
            )
            link.copyId = result.orderId
            link.quantity = quantity
            this.book.modified(copy, result)
            this.#tell('changed', {
                order: this.book.orders.get(result.orderId) ?? result.order,
                source: order,
            })
        } catch (error) {
            this.#failed(error, { order: copy, source: order })
        }
    }

    /** Sends an order, once. */
    async #send(
        body: CreateOrderInput,
        source: Order | null,
    ): Promise<Order | 'refused' | 'unclear'> {
        try {
            const { order } = accepted(
                await this.#on.client.orders.create({
                    id: idOf(this.account),
                    body,
                }),
            )
            if (order.id === null) {
                // Nobody can tell what becomes of it.
                this.isUnclear = true
                this.#tell('unclear', { order, source })

                return 'unclear'
            }
            this.#keep(order)
            this.#tell('sent', { order, source })

            return order
        } catch (error) {
            this.#failed(error, { source })

            return mayHaveBeenSent(error) ? 'unclear' : 'refused'
        }
    }

    #keep(order: Order): void {
        if (order.type === 'market' && order.id !== null) {
            const key = keyOfPosition(order)
            const ids = this.#market.get(key) ?? new Set()
            this.#market.set(key, ids.add(order.id))
        }
        this.book.sent(order)
    }

    /** The market orders of this copier that are not filled yet. */
    #marketAt(key: string): Order[] {
        return [...(this.#market.get(key) ?? [])].flatMap(id => {
            const order = this.book.orders.get(id)

            return order !== undefined && isWorking(order) ? [order] : []
        })
    }

    /** Copies with a market order, so that this account does what the source did. */
    async #fire({ order, before, after, isWhole, at }: Shot): Promise<void> {
        const key = keyOfPosition(order)
        const can = await this.#can(order.assetClass)
        if (!isTraded(can, order)) {
            this.#left(order, 'elsewhere')

            return
        }
        // What was sent before counts first.
        const isFilled = () => this.#marketAt(key).length === 0
        await until(this.book, isFilled, FILLED_MS)
        if (!this.isCopying) {
            return
        }
        const decimals = decimalsFor(can, order.assetClass, before - after)
        const should = (held: number) =>
            shouldHold(held, this.settings, decimals)
        const isOut = !isZero(before) && after * before <= 0
        if (isOut) {
            for (const waiting of this.#marketAt(key)) {
                await this.#cancelOrder(waiting, order)
            }
            const isClosed = await this.#close(order, Math.sign(before))
            if (isZero(after) || !this.isCopying) {
                return
            }
            if (!isClosed) {
                this.#left(order, 'open')

                return
            }
        }
        const more = isOut
            ? should(after)
            : exact(should(after) - should(before))
        if (!isOut && Math.abs(after) < Math.abs(before)) {
            await this.#reduce(order, more, before)

            return
        }
        const way = signOf(order)
        const room = this.#room(key, way)
        const quantity = Math.min(Math.abs(more), room)
        const why: NotCopied | null = !this.#ledger.isSure
            ? 'link'
            : isZero(more)
              ? partOf(Math.abs(after), this.settings.ratio, decimals) >=
                this.settings.max
                  ? 'max'
                  : 'small'
              : room === 0
                ? 'max'
                : this.isUnclear
                  ? 'unclear'
                  : this.account.isLocked
                    ? 'locked'
                    : !can.supportedOrderTypes.includes('market')
                      ? 'untraded'
                      : Date.now() - at > LATE_MS
                        ? 'late'
                        : null
        if (why !== null) {
            this.#left(order, why)

            return
        }
        const { book } = this.#on.source
        if (isWhole) {
            await until(book, () => !isAlone(order, book), SETTLE_MS)
            if (!this.isCopying) {
                return
            }
        }
        const exits = isWhole ? exitsWith(exitsOf(order, book), can) : null
        const copy = await this.#send(
            { ...marketOrder(order, way * quantity), ...exits },
            order,
        )
        if (typeof copy !== 'string' && exits !== null) {
            this.#attach(order, copy)
        }
    }

    /** Sells or buys back a part of what is held. */
    async #reduce(order: Order, less: number, before: number): Promise<void> {
        const key = keyOfPosition(order)
        const held = this.#ledger.held(key)
        const quantity =
            held * before > 0 ? Math.min(Math.abs(less), Math.abs(held)) : 0
        if (isZero(quantity)) {
            return
        }
        if (isZero(quantity - Math.abs(held))) {
            await this.#close(order, Math.sign(before))
        } else if (this.#ledger.isSure) {
            await this.#send(
                marketOrder(order, -Math.sign(held) * quantity),
                order,
            )
        } else {
            this.#left(order, 'link')
        }
    }

    /**
     * Closes what is held on a side, with its exits canceled first: some brokers keep the shares for them. The broker works out how much that is,
     * so that nothing can be opened. False when it is not closed.
     */
    async #close(
        source: Pick<Order, 'symbol' | 'assetClass'>,
        side: number,
    ): Promise<boolean> {
        const key = keyOfPosition(source)
        const held = () => this.#ledger.held(key) * side
        if (this.#ledger.isSure && !(held() > 0)) {
            return isZero(held())
        }
        const exits = [...this.#links.values()].filter(
            link =>
                link.isExit &&
                link.state !== 'over' &&
                !link.isCancelAsked &&
                keyOfPosition(link.order) === key &&
                this.#copyOf(link) !== null,
        )
        await Promise.all(exits.map(link => this.#cancel(link)))
        if (this.#ledger.isSure && !(held() > 0)) {
            // One of them was filled right before.
            return isZero(held())
        }
        const { symbol, assetClass } = source
        try {
            const { order } = accepted(
                await this.#on.client.positions.close({
                    id: idOf(this.account),
                    symbol,
                    assetClass: assetClass as AssetClass,
                }),
            )
            this.#keep(order)
            this.#tell('closed', { order, source: null })
        } catch (error) {
            if (hasCode(error, 'position_not_found')) {
                return true
            }
            this.#failed(error, { source: null }, symbol)

            return false
        }

        return until(this.book, () => isZero(held()), FILLED_MS)
    }

    async #cancelOrder(order: Order, source: Order | null): Promise<void> {
        const isOver = () =>
            !isWorking(this.book.orders.get(order.id ?? '') ?? order)
        try {
            await this.#on.client.orders.cancel({
                id: idOf(this.account),
                orderId: order.id ?? '',
            })
            this.#tell('canceled', { order, source })
            await until(this.book, isOver, FILLED_MS)
        } catch (error) {
            // A stop loss that went with its take profit cannot be canceled itself.
            if (await until(this.book, isOver, SETTLE_MS)) {
                this.#tell('canceled', { order, source })
            } else {
                this.#failed(error, { order, source })
            }
        }
    }

    /** What is held here and should not be, or the other way around. */
    get differences(): Difference[] {
        const { source } = this.#on
        if (!source.isSure || this.book.read !== 'ready') {
            return []
        }

        return this.all.filter(({ held, should }) => !isZero(held - should))
    }

    /** All that is held here or should be. */
    get all(): Difference[] {
        const { source } = this.#on
        const found = new Map(
            [
                ...source.book.positions.values(),
                ...this.book.positions.values(),
            ].map(position => [keyOfPosition(position), position]),
        )

        return [...found].map(([key, { symbol, assetClass }]) => ({
            symbol,
            assetClass,
            held: this.#ledger.told(key),
            // The copy of a market order can be filled first. Then it is the source that is behind.
            should: source.working(key).some(({ type }) => type === 'market')
                ? this.#ledger.told(key)
                : this.#shouldNow(key, assetClass),
        }))
    }

    #shouldNow(key: string, assetClass: Order['assetClass']): number {
        const held = this.#on.source.told(key)
        const can = this.#on.capabilities.known(this.account, assetClass)

        return this.settings.ratio > 0 && this.settings.max > 0
            ? shouldHold(
                  held,
                  this.settings,
                  decimalsFor(can, assetClass, held),
              )
            : 0
    }

    /** Whether something is on its way. */
    get isBusy(): boolean {
        return this.#running.size > 0
    }

    /** Whether `match` can do something about a symbol now. */
    canMatch(symbol: Pick<Order, 'symbol' | 'assetClass'>): boolean {
        const { source } = this.#on

        return (
            source.isSure &&
            this.whyNot === null &&
            !this.isUnclear &&
            !this.isFlattening &&
            !this.#running.has(keyOfPosition(symbol))
        )
    }

    /** The person wants what they were shown: this account to hold `should` of a symbol. It is done with one order, or closed. */
    async match({
        symbol,
        assetClass,
        held,
        should,
    }: Difference): Promise<void> {
        const wanted = { symbol, assetClass }
        const key = keyOfPosition(wanted)
        if (!this.canMatch(wanted)) {
            return
        }
        const isAsShown = () =>
            isZero(this.#ledger.told(key) - held) &&
            isZero(this.#shouldNow(key, assetClass) - should)
        if (!this.#ledger.hasBegun) {
            this.#ledger.begin()
        }
        await this.#lock(key, async () => {
            await this.#can(assetClass)
            // An entry that was filled in the source and still waits here would come on top.
            for (const link of this.#links.values()) {
                if (
                    keyOfPosition(link.order) === key &&
                    !link.isExit &&
                    !isWorking(link.order) &&
                    link.state !== 'over' &&
                    this.#copyOf(link) !== null
                ) {
                    await this.#cancel(link)
                }
            }
            if (!isAsShown()) {
                this.#left(null, 'late', symbol)

                return
            }
            if (should === 0 || should * held < 0) {
                await this.#close(wanted, Math.sign(held))

                return
            }
            if (Math.abs(should) > Math.abs(held) && this.account.isLocked) {
                this.#left(null, 'locked', symbol)

                return
            }
            await this.#send(marketOrder(wanted, exact(should - held)), null)
            await until(
                this.book,
                () => this.#marketAt(key).length === 0,
                FILLED_MS,
            )
        })
    }

    /** Cancels every order in the account and closes every position, whoever opened them. It is paused from then on. */
    async flatten(): Promise<void> {
        if (this.isFlattening) {
            return
        }
        this.isPaused = true
        this.isFlattening = true
        this.gotOut = null
        this.#shots.clear()
        this.#on.onChange()
        // What is on its way could be filled after everything is closed.
        await Promise.race([
            Promise.all(this.#running.values()),
            new Promise(resolve => setTimeout(resolve, SETTLE_MS)),
        ])
        for (const link of this.#links.values()) {
            link.state = 'over'
        }
        this.gotOut = await getOut(this.#on.client, this.book)
        this.isUnclear ||= this.gotOut.isUnclear || this.#running.size > 0
        this.isFlattening = false
        this.#on.onChange()
    }

    #left(order: Order | null, why: NotCopied, symbol = ''): void {
        this.#tell('left', { source: order, why }, symbol)
    }

    #failed(error: unknown, parts: Partial<CopyEvent>, symbol?: string): void {
        const isUnclear = mayHaveBeenSent(error)
        this.isUnclear ||= isUnclear
        this.#tell(
            isUnclear ? 'unclear' : 'refused',
            { error, ...parts },
            symbol,
        )
        this.book.load()
    }

    #tell(
        kind: CopyEvent['kind'],
        parts: Partial<CopyEvent>,
        symbol?: string,
    ): void {
        const event: CopyEvent = {
            at: new Date(),
            account: this.account,
            symbol: symbol || parts.order?.symbol || parts.source?.symbol || '',
            kind,
            order: null,
            source: null,
            why: null,
            error: null,
            ...parts,
        }
        // The person set the size. That a part of it is nothing, or no more, is no problem.
        const isProblem =
            ['refused', 'unclear'].includes(kind) ||
            (kind === 'left' && event.why !== 'small' && event.why !== 'max')
        // One without an answer matters more than what comes after it.
        if (isProblem && this.problem?.kind !== 'unclear') {
            this.problem = event
        }
        this.#on.onEvent(event)
    }

    close(): void {
        this.turnOff()
        this.#stop()
        this.#ledger.close()
        this.#timers.forEach(clearTimeout)
    }
}
