// The bars of one symbol and timeframe, without a gap and in order. What is missing is read page by page, several at the same time.
import { barOf, type ChartBar, MAX_BARS } from '@traderspost/accounts'
import { packBars, unpackBars } from '@traderspost/engine'
import type { BarList } from '@traderspost/sdk'
import type { BarStore } from './store.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
/** How many bars before the first day the indicators get to start with. */
export const WARM_UP = 300
/** How many of the last ones are read again with the new ones, to see whether they are still the same. */
const OVERLAP = 10
/** For so long nobody asks again whether there are new ones. */
const FRESH = MINUTE
/** A bar is corrected in the days after it, if at all. Only older ones are kept for the next time. */
const FINAL = 3 * DAY
/** They are read from the start again after this, whatever is known of them. */
const OLDEST = 30 * DAY
/** How long what was compared counts. */
const COMPARED = 12 * HOUR
/** How many of the kept ones are compared, somewhere between the first and the last. */
const SAMPLE = 500
/** With fewer new ones it is not worth writing. */
const WORTH_KEEPING = 500

/** It was asked for more bars than one test should read. */
export class TooManyBarsError extends Error {}
/** Nothing was traded in that time, or nobody has bars of it. */
export class NoBarsError extends Error {}

const tooMany = () =>
    new TooManyBarsError(
        'That are too many bars. Choose a longer timeframe or a shorter time.',
    )

interface PageAsked {
    limit: number
    start?: number
    end?: number
}

interface ShelfOptions {
    key: string
    store: BarStore | null
    /** How long a bar takes at most. */
    length: number
    /** How many bars there may be. */
    most: number
    atOnce: number
    /** How much of the clock has bars, about. */
    share: number
    readPage: (
        asked: PageAsked,
        signal: AbortSignal | undefined,
    ) => Promise<BarList>
}

/** The place of the first bar that begins at a moment or later. */
function placeOf(bars: readonly ChartBar[], time: number): number {
    let low = 0
    let high = bars.length
    while (low < high) {
        const middle = (low + high) >> 1
        if ((bars[middle]?.time ?? Infinity) < time) {
            low = middle + 1
        } else {
            high = middle
        }
    }

    return low
}

const isSamePrice = (one: ChartBar, other: ChartBar | undefined): boolean =>
    other !== undefined &&
    one.time === other.time &&
    one.open === other.open &&
    one.high === other.high &&
    one.low === other.low &&
    one.close === other.close

const areSame = (some: ChartBar[], others: ChartBar[]): boolean =>
    some.length === others.length &&
    some.every((one, index) => {
        const other = others[index]

        return isSamePrice(one, other) && one.volume === other?.volume
    })

export class Shelf {
    #options: ShelfOptions
    #bars: ChartBar[] = []
    /** They are known from this moment up to the other one. */
    #from = Infinity
    #to = -Infinity
    #isFirst = false
    /** Up to when it was asked for new ones. */
    #askedTo = -Infinity
    #readAt = 0
    #comparedAt = 0
    /** How many were read since they were written to the store. */
    #added = 0
    #isOpened = false
    #queue: Promise<unknown> = Promise.resolve()
    #storing: Promise<void> = Promise.resolve()

    constructor(options: ShelfOptions) {
        this.#options = options
    }

    /** Those between two moments that are closed, and the last ones before. */
    read(
        from: number,
        to: number,
        onProgress: (part: number) => void,
        signal: AbortSignal | undefined,
    ): Promise<ChartBar[]> {
        // One at a time, so that two do not ask for the same page.
        const turn = this.#queue.then(async () => {
            signal?.throwIfAborted()
            await this.#open()
            await this.#fill(from, to, onProgress, signal)

            return this.#between(from, to)
        })
        // What was read until it was stopped is of use too.
        this.#queue = turn.catch(() => {}).then(() => this.#keep())

        return turn
    }

    #between(from: number, to: number): ChartBar[] {
        const first = placeOf(this.#bars, from)
        const last = placeOf(
            this.#bars,
            Math.min(to, Date.now() - this.#options.length + 1),
        )
        if (last - first > this.#options.most) {
            throw tooMany()
        }

        return this.#bars.slice(Math.max(0, first - WARM_UP), last)
    }

    async #fill(
        from: number,
        to: number,
        onProgress: (part: number) => void,
        signal: AbortSignal | undefined,
    ): Promise<void> {
        const now = Date.now()
        const end = Math.min(to, now)
        if (from >= end) {
            return
        }
        await this.#compare(now, signal)
        if (
            this.#bars.length > 0 &&
            end > Math.max(this.#to, this.#askedTo + FRESH)
        ) {
            await this.#newer(end, now, signal)
        }
        if (this.#bars.length === 0) {
            this.#empty()
            this.#from = end
            this.#to = Math.min(end, now - this.#options.length + 1)
            this.#askedTo = end
            this.#readAt = now
            this.#comparedAt = now
        }
        if (from < this.#from && !this.#isFirst) {
            await this.#older(from, end, onProgress, signal)
        }
        onProgress(1)
        while (!this.#isFirst && placeOf(this.#bars, from) < WARM_UP) {
            const page = await this.#options.readPage(
                {
                    limit: WARM_UP - placeOf(this.#bars, from),
                    end: this.#from,
                },
                signal,
            )
            this.#addOlder(page.data.map(barOf))
            this.#from = page.olderEnd?.getTime() ?? this.#from
            this.#isFirst = page.olderEnd === null
        }
    }

    #empty(): void {
        this.#bars = []
        this.#from = Infinity
        this.#to = -Infinity
        this.#isFirst = false
        this.#askedTo = -Infinity
        this.#added = 0
    }

    /** Forgets them when TradersPost has other ones by now: after a split all prices of the past are others, and a bar can be corrected. */
    async #compare(
        now: number,
        signal: AbortSignal | undefined,
    ): Promise<void> {
        if (this.#bars.length === 0 || now < this.#comparedAt + COMPARED) {
            return
        }
        const isOld = now > this.#readAt + OLDEST
        if (!isOld) {
            const first = Math.floor(
                Math.random() * Math.max(1, this.#bars.length - SAMPLE),
            )
            // With only bars of the last days it is these, which a split changes too.
            const final = placeOf(this.#bars, now - FINAL) || this.#bars.length
            const isSame = await Promise.all(
                [
                    this.#bars.slice(first, Math.min(first + SAMPLE, final)),
                    this.#bars.slice(Math.max(0, final - OVERLAP), final),
                ].map(async some => {
                    const [one] = some
                    const last = some.at(-1)
                    if (one === undefined || last === undefined) {
                        return true
                    }
                    const { data } = await this.#options.readPage(
                        {
                            limit: MAX_BARS,
                            start: one.time,
                            end: last.time + 1_000,
                        },
                        signal,
                    )

                    return areSame(some, data.map(barOf))
                }),
            )
            if (isSame.every(Boolean)) {
                this.#comparedAt = now

                return
            }
        }
        this.#empty()
        this.#forget()
    }

    /** What came since, with some that are known already. When these have other prices, all of the past has. */
    async #newer(
        end: number,
        now: number,
        signal: AbortSignal | undefined,
    ): Promise<void> {
        const known = this.#bars.at(-OVERLAP) ?? this.#bars[0]
        if (known === undefined) {
            return
        }
        const found: ChartBar[] = []
        await this.#segment(known.time, end, signal, {
            onBars: bars => found.unshift(...bars),
        })
        if (!isSamePrice(known, found[0])) {
            this.#empty()
            this.#forget()

            return
        }
        const closed = found.slice(
            0,
            placeOf(found, now - this.#options.length + 1),
        )
        this.#added += closed.length - OVERLAP
        this.#bars = [
            ...this.#bars.slice(0, placeOf(this.#bars, known.time)),
            ...closed,
        ]
        this.#to = Math.min(end, now - this.#options.length + 1)
        this.#askedTo = end
    }

    async #older(
        from: number,
        wantedTo: number,
        onProgress: (part: number) => void,
        signal: AbortSignal | undefined,
    ): Promise<void> {
        const { most } = this.#options
        const end = this.#from
        const wantedEnd = Math.min(end, wantedTo)
        const pages: ChartBar[][] = []
        let count = placeOf(this.#bars, wantedTo)
        const parts = Math.ceil((wantedEnd - from) / this.#part)
        if (parts * 0.95 * MAX_BARS > most) {
            // A symbol that is not that old has less.
            const { data } = await this.#options.readPage(
                { limit: 1, start: from, end: from + this.#part },
                signal,
            )
            if (data.length > 0) {
                throw tooMany()
            }
        }
        try {
            await this.#segment(from, end, signal, {
                onBars: (bars, start) => {
                    pages.push(bars)
                    count += placeOf(bars, wantedTo)
                    this.#from = start
                    onProgress((end - start) / (end - from))
                    if (count > most) {
                        throw tooMany()
                    }
                },
                onFirst: () => {
                    this.#isFirst = true
                },
            })
        } finally {
            this.#addOlder(pages.reverse().flat())
        }
    }

    /** How long a time is about one page. A little less, as a week is not always the same. */
    get #part(): number {
        const { length, share } = this.#options

        return Math.ceil((0.97 * MAX_BARS * length) / share / 1_000) * 1_000
    }

    #addOlder(bars: ChartBar[]): void {
        // One that is forming is not kept.
        const closed = bars.slice(
            0,
            placeOf(bars, Date.now() - this.#options.length + 1),
        )
        this.#added += closed.length
        this.#bars = closed.concat(this.#bars)
    }

    /**
     * Reads a piece of time in parts that are about a page each, the newest first and several at once. `onBars` gets them in that order, with the moment
     * from which on they are known.
     */
    async #segment(
        from: number,
        to: number,
        signal: AbortSignal | undefined,
        {
            onBars,
            onFirst = () => {},
        }: {
            onBars: (bars: ChartBar[], from: number) => void
            onFirst?: () => void
        },
    ): Promise<void> {
        const { atOnce, readPage } = this.#options
        const part = this.#part
        const count = Math.ceil((to - from) / part)
        const startOf = (index: number) =>
            Math.max(from, to - (index + 1) * part)
        const readPart = async (index: number): Promise<ChartBar[]> => {
            const start = startOf(index)
            const bars: ChartBar[] = []
            let end: number | undefined = to - index * part
            while (end !== undefined && end > start) {
                const page: BarList = await readPage(
                    { limit: MAX_BARS, start, end },
                    signal,
                )
                bars.unshift(...page.data.map(barOf))
                end = page.olderEnd?.getTime()
            }

            return bars
        }
        const done: (ChartBar[] | undefined)[] = []
        let next = 0
        let told = 0
        /** There is nothing in this part and before. */
        let none = Infinity
        const stop = new AbortController()
        await Promise.all(
            Array.from({ length: Math.min(atOnce, count) }, async () => {
                while (next < Math.min(count, none) && !stop.signal.aborted) {
                    const index = next
                    next += 1
                    try {
                        const bars = await readPart(index)
                        if (bars.length === 0 && index < none) {
                            const before = await readPage(
                                { limit: 1, end: startOf(index) },
                                signal,
                            )
                            if (
                                before.data.length === 0 &&
                                before.olderEnd === null
                            ) {
                                none = Math.min(none, index)
                            }
                        }
                        done[index] = bars
                        signal?.throwIfAborted()
                        if (stop.signal.aborted) {
                            // There would be a gap before it.
                            return
                        }
                        for (
                            let ready = done[told];
                            ready !== undefined;
                            ready = done[told]
                        ) {
                            done[told] = undefined
                            onBars(ready, startOf(told))
                            told += 1
                        }
                    } catch (error) {
                        stop.abort()
                        throw error
                    }
                }
            }),
        )
        if (none < Infinity) {
            onBars([], from)
            onFirst()
        }
    }

    /** What was kept the time before, once. */
    async #open(): Promise<void> {
        const { store, key } = this.#options
        if (this.#isOpened) {
            return
        }
        this.#isOpened = true
        // Without the store it only takes longer.
        const kept = (await store?.read(key).catch(() => null)) ?? null
        if (kept === null) {
            return
        }
        this.#bars = unpackBars(kept.bars)
        this.#from = kept.from
        this.#to = this.#bars.at(-1)?.time ?? -Infinity
        this.#isFirst = kept.isFirst
        this.#readAt = kept.readAt
    }

    /** Writes to the store without holding anything up, in order. */
    #keep(): void {
        const { store, key } = this.#options
        const final = placeOf(this.#bars, Date.now() - FINAL)
        if (store === null || this.#added < WORTH_KEEPING || final === 0) {
            return
        }
        this.#added = 0
        const kept = {
            bars: packBars(this.#bars.slice(0, final)),
            from: this.#from,
            isFirst: this.#isFirst,
            readAt: this.#readAt,
        }
        this.#store(() => store.write(key, kept))
    }

    #forget(): void {
        const { store, key } = this.#options
        if (store !== null) {
            this.#store(() => store.remove(key))
        }
    }

    #store(change: () => Promise<void>): void {
        // A browser can have no room, for one. They are read again then.
        this.#storing = this.#storing.then(change).catch(() => {})
    }
}
