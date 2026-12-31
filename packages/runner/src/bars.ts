import {
    type Account,
    barsOf,
    type ChartBar,
    type Feed,
    History,
    type Instrument,
    OWN_CLASSES,
    type Timeframe,
} from '@traderspost/accounts'
import type { BarSessionChoice, TradersPostClient } from '@traderspost/sdk'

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

/** How many bars before the first day the indicators get to start with. */
export const WARM_UP = 300
/** More than this takes minutes to read. */
export const MOST_BARS = 100_000

const OWN_FEED: Feed = { name: 'traderspost', label: 'TradersPost' }

/** It was asked for more bars than one test should read. */
export class TooManyBarsError extends Error {}
/** Nothing was traded in that time, or nobody has bars of it. */
export class NoBarsError extends Error {}

/** Bars that were read, and what the last read of them is told. */
interface Kept {
    history: History
    onPage: (olderEnd: number | null, count: number) => void
}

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

/** Reads bars and keeps them, so that trying other inputs reads nothing again. */
export class BarReader {
    #client: TradersPostClient
    #kept = new Map<string, Kept>()

    constructor(client: TradersPostClient) {
        this.#client = client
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
        const { ticker, timeframe, session, from } = wanted
        const now = Date.now()
        const to = Math.min(wanted.to, now)
        const kept = this.#keptOf(
            feedFor(ticker, account),
            ticker,
            timeframe,
            session,
        )
        const { history } = kept
        kept.onPage = (olderEnd, count) => {
            signal?.throwIfAborted()
            if (count > MOST_BARS) {
                throw new TooManyBarsError(
                    'That are too many bars. Choose a longer timeframe or a shorter time.',
                )
            }
            onProgress(
                olderEnd === null
                    ? 1
                    : Math.min(1, Math.max(0, (now - olderEnd) / (now - from))),
            )
        }
        if (history.bars.size > 0) {
            await history.newest()
        }
        const bars = await history.read({ from, to })
        signal?.throwIfAborted()
        const before = await history.read({ to: from, limit: WARM_UP })
        signal?.throwIfAborted()
        const closed = bars.filter(
            ({ time }) => time + LENGTHS[timeframe] <= now,
        )
        if (closed.length === 0) {
            throw new NoBarsError('There are no bars of this symbol then.')
        }

        return [...before, ...closed]
    }

    #keptOf(
        feed: Feed,
        { symbol, assetClass }: Instrument,
        timeframe: Timeframe,
        session: BarSessionChoice,
    ): Kept {
        const key = [
            feed.account,
            symbol,
            assetClass,
            timeframe,
            session,
        ].join()
        const known = this.#kept.get(key)
        if (known !== undefined) {
            return known
        }
        const history: History = new History(async asked => {
            const page = await barsOf(this.#client, feed, {
                symbol,
                assetClass,
                timeframe,
                session,
                ...asked,
            })
            kept.onPage(
                page.olderEnd?.getTime() ?? null,
                history.bars.size + page.data.length,
            )

            return page
        })
        const kept: Kept = { history, onPage: () => {} }
        this.#kept.set(key, kept)

        return kept
    }
}
