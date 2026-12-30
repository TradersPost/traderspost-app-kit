// Copies what happens in one account to other accounts of the same person. It is not made to trade for somebody else: every account comes from one
// sign-in, and copying is on only while the person has it on, in an app that is open.

import {
    type AccountBook,
    type Capabilities,
    idOf,
    keyOfPosition,
    NotSentError,
    Store,
} from '@traderspost/accounts'
import type { Order, TradersPostClient } from '@traderspost/sdk'
import {
    type CopyEvent,
    type CopySettings,
    CopyTarget,
    type Shot,
} from './copy-target.ts'
import { type GotOut, getOut } from './get-out.ts'
import { type Change, exact, Ledger, leftOf, signOf } from './ledger.ts'

/**
 * Why copying cannot be turned on:
 * - `targets`: there is no account to copy to, or none that can get anything
 * - `untold`: the broker of the source does not tell of changes
 * - `reading`: what is in the source is not known yet, or could not be read
 * - `link`: changes of the source do not arrive right now
 */
export type NoStart = 'targets' | 'untold' | 'reading' | 'link'

interface CopierOptions {
    client: TradersPostClient
    capabilities: Capabilities
    /** The account that is copied. Each book is of another account. */
    source: AccountBook
    targets: { book: AccountBook; settings: CopySettings }[]
    /** Is told of all that is done, and of what is not. */
    onEvent?: (event: CopyEvent) => void
}

/** After the stream was away, this long what is told of can be old. */
const GAP_MS = 5_000

export class Copier extends Store {
    /** Off at the start. Only the person turns it on. */
    isOn = false
    readonly source: AccountBook
    readonly targets: CopyTarget[]
    isFlatteningSource = false
    /** What was left the last time the source was closed, or null. */
    sourceGotOut: GotOut | null = null
    #client: TradersPostClient
    #ledger: Ledger
    #hasGap = false
    #gapUntil = 0
    #stop: () => void

    constructor({
        client,
        capabilities,
        source,
        targets,
        onEvent = () => {},
    }: CopierOptions) {
        super()
        const ids = [source, ...targets.map(({ book }) => book)].map(book =>
            idOf(book.account),
        )
        if (new Set(ids).size < ids.length) {
            throw new Error('An account cannot be copied to itself, or twice.')
        }
        this.source = source
        this.#client = client
        this.#ledger = new Ledger(source, () => this.#update())
        this.targets = targets.map(
            target =>
                new CopyTarget({
                    ...target,
                    client,
                    capabilities,
                    source: this.#ledger,
                    onEvent,
                    onChange: () => this.changed(),
                }),
        )
        this.#stop = source.onChange(() => this.#update())
        for (const { book } of targets) {
            book.onChange(() => this.changed())
        }
    }

    get whyNot(): NoStart | null {
        const { link, read } = this.source
        if (link === 'unsupported') {
            return 'untold'
        }
        if (read !== 'ready') {
            return 'reading'
        }
        if (link !== 'live') {
            return 'link'
        }

        return this.targets.some(({ whyNot }) => whyNot === null)
            ? null
            : 'targets'
    }

    /**
     * The person said yes: from now on orders are sent in the other accounts when something happens in the source. Only call this when they did,
     * after your app told them so, and never by itself, as after a reload. What is held or works already is not copied.
     */
    start(): void {
        const why = this.whyNot
        if (why !== null) {
            throw new NotSentError(`Copying cannot be turned on: ${why}.`)
        }
        if (!this.#ledger.hasBegun) {
            this.#ledger.begin()
            this.#hasGap = false
            this.#gapUntil = 0
        }
        this.isOn = true
        for (const target of this.targets) {
            target.turnOn()
        }
        this.changed()
    }

    /** Nothing new is sent. What was sent stays at the brokers. */
    stop(): void {
        this.isOn = false
        for (const target of this.targets) {
            target.turnOff()
        }
        this.changed()
    }

    #update(): void {
        const { link } = this.source
        if (link !== 'live') {
            this.#hasGap = true
        } else if (this.#hasGap) {
            this.#hasGap = false
            this.#gapUntil = Date.now() + GAP_MS
        }
        this.#ledger.update(change => this.#tell(change))
        for (const target of this.targets) {
            target.update()
        }
        this.changed()
    }

    #tell({ order, isFirst, before, filled }: Change): void {
        const at = Date.now()
        const way = signOf(order)
        // What was sent and is not filled yet counts too: a quick sell after a buy gets out of it.
        const start = exact(before + this.#onItsWay(order))
        const whole: Shot = {
            order,
            before: start,
            after: exact(start + way * Number(order.quantity)),
            isWhole: true,
            at,
        }
        const shot: Shot | null =
            filled > 0
                ? {
                      order,
                      before,
                      after: exact(before + way * filled),
                      isWhole: false,
                      at,
                  }
                : null
        for (const target of this.targets) {
            target.saw({
                order,
                isFirst,
                filled,
                isLate: at < this.#gapUntil,
                whole,
                shot,
            })
        }
    }

    /** What the other market orders in the symbol are about to change. */
    #onItsWay(order: Order): number {
        return this.#ledger
            .working(keyOfPosition(order))
            .filter(
                one =>
                    one.id !== order.id &&
                    this.#ledger.hasSeen(one) &&
                    one.type === 'market' &&
                    one.notional === null,
            )
            .reduce((sum, one) => sum + signOf(one) * leftOf(one), 0)
    }

    /**
     * Closes everything in the source. While copying is on, the others follow, as with any other order. Only call it when the person said so: it
     * closes what your app did not open too.
     */
    async flattenSource(): Promise<void> {
        if (this.isFlatteningSource) {
            return
        }
        this.isFlatteningSource = true
        this.sourceGotOut = null
        this.changed()
        this.sourceGotOut = await getOut(this.#client, this.source)
        this.isFlatteningSource = false
        this.changed()
    }

    /** Turns copying off, then closes everything in every account at the same time. Only call it when the person said so. */
    async flattenAll(): Promise<void> {
        this.stop()
        const paused = this.targets.filter(({ isPaused }) => isPaused)
        await Promise.all([
            this.flattenSource(),
            ...this.targets.map(target => target.flatten()),
        ])
        for (const target of this.targets) {
            target.isPaused = paused.includes(target)
        }
        this.changed()
    }

    /** Lets go of the accounts, for good. The books stay open. */
    close(): void {
        this.isOn = false
        this.#stop()
        this.#ledger.close()
        for (const target of this.targets) {
            target.close()
        }
    }
}
