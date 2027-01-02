import {
    type Account,
    barsOf,
    type ChartBar,
    type Feed,
    type Instrument,
    OWN_CLASSES,
    type Timeframe,
} from '@traderspost/accounts'
import type { BarSessionChoice, TradersPostClient } from '@traderspost/sdk'
import { paceOf } from './pace.ts'
import { NoBarsError, Shelf } from './shelf.ts'
import type { BarStore } from './store.ts'

const MINUTE = 60_000
const DAY = 1_440 * MINUTE
/** How long a bar takes at most. */
export const LENGTHS: Record<Timeframe, number> = {
    '1m': MINUTE,
    '5m': 5 * MINUTE,
    '15m': 15 * MINUTE,
    '30m': 30 * MINUTE,
    '1h': 60 * MINUTE,
    '4h': 240 * MINUTE,
    '1d': DAY,
    '1w': 7 * DAY,
    '1mo': 31 * DAY,
}
/** The smaller bars that tell how the price moved inside of one. */
const FINER: Partial<Record<Timeframe, Timeframe>> = {
    '5m': '1m',
    '15m': '1m',
    '30m': '5m',
    '1h': '5m',
    '4h': '15m',
    '1d': '30m',
}

/** Null when nothing smaller belongs to them for certain, as the hours of a day of futures do not. */
export function finerOf({
    ticker: { assetClass },
    timeframe,
    session,
}: Pick<BarsWanted, 'ticker' | 'timeframe' | 'session'>): Timeframe | null {
    const isWhole =
        LENGTHS[timeframe] < DAY ||
        assetClass === 'crypto' ||
        (assetClass === 'us_equity' && session === 'regular')

    return isWhole ? (FINER[timeframe] ?? null) : null
}

/** More than this takes too long to read, and too much memory. That is 20 years of one-minute bars of a stock and more. */
export const MOST_BARS = 3_000_000
/** A broker allows fewer questions in a minute. */
const MOST_BARS_OF_BROKER = 100_000

const OWN_FEED: Feed = { name: 'traderspost', label: 'TradersPost' }

export interface BarsWanted {
    ticker: Instrument
    timeframe: Timeframe
    session: BarSessionChoice
    /** The first moment, and the moment after the last one. */
    from: number
    to: number
}

/** Where the bars come from: TradersPost for what it has, as it has them for longest, and otherwise the broker of the account. */
export function feedFor(
    { assetClass }: Instrument,
    account: Account | null,
): Feed {
    if (OWN_CLASSES.includes(assetClass)) {
        return OWN_FEED
    }
    const feed = account?.feeds.find(one => one.account !== undefined)
    if (feed === undefined) {
        throw new NoBarsError(
            'The bars of this symbol come from a broker. Choose an account whose broker has them.',
        )
    }

    return feed
}

/** Whether a bar is as long as a day, and so has a date but no hour. */
export const isOfDays = (timeframe: Timeframe): boolean =>
    LENGTHS[timeframe] >= DAY

/** Reads bars and keeps them, so that trying other inputs reads nothing again. With a store, the ones of long ago are still there the next time. */
export class BarReader {
    #client: TradersPostClient
    #store: BarStore | null
    #shelves = new Map<string, Shelf>()

    constructor(
        client: TradersPostClient,
        {
            store = null,
        }: {
            /** Where bars stay for the next time, as `PageBars` or `FileBars`. */
            store?: BarStore | null
        } = {},
    ) {
        this.#client = client
        this.#store = store
    }

    /** Those of the time, with some before it. Only bars that are closed. */
    async read(
        wanted: BarsWanted,
        {
            account = null,
            onProgress = () => {},
            signal,
        }: {
            account?: Account | null
            /** From 0 to 1. */
            onProgress?: (part: number) => void
            signal?: AbortSignal
        } = {},
    ): Promise<ChartBar[]> {
        const { ticker, timeframe, session, from, to } = wanted
        const shelf = this.#shelfOf(
            feedFor(ticker, account),
            ticker,
            timeframe,
            session,
        )
        const bars = await shelf.read(from, to, onProgress, signal)
        signal?.throwIfAborted()
        if ((bars.at(-1)?.time ?? -Infinity) < from) {
            throw new NoBarsError('There are no bars of this symbol then.')
        }

        return bars
    }

    #shelfOf(
        feed: Feed,
        { symbol, assetClass }: Instrument,
        timeframe: Timeframe,
        session: BarSessionChoice,
    ): Shelf {
        const key = [
            feed.account,
            symbol,
            assetClass,
            timeframe,
            session,
        ].join()
        const known = this.#shelves.get(key)
        if (known !== undefined) {
            return known
        }
        const isOwn = feed.account === undefined
        const pace = paceOf(this.#client, isOwn)
        const shelf = new Shelf({
            key,
            store: this.#store,
            length: LENGTHS[timeframe],
            most: isOwn ? MOST_BARS : MOST_BARS_OF_BROKER,
            atOnce: pace.atOnce,
            share: shareOf(assetClass, timeframe, session),
            readPage: (asked, signal) =>
                pace.take(
                    () =>
                        barsOf(this.#client, feed, {
                            symbol,
                            assetClass,
                            timeframe,
                            session,
                            ...asked,
                        }),
                    signal,
                ),
        })
        this.#shelves.set(key, shelf)

        return shelf
    }
}

/** How much of the clock has bars, about. It says how long a time fills one page. */
function shareOf(
    assetClass: Instrument['assetClass'],
    timeframe: Timeframe,
    session: BarSessionChoice,
): number {
    if (assetClass === 'crypto' || LENGTHS[timeframe] > DAY) {
        return 1
    }
    const week = 5 / 7
    if (assetClass !== 'us_equity' || timeframe === '1d') {
        return week
    }

    return (week * (session === 'extended' ? 16 : 6.5)) / 24
}
