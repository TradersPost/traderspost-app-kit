// What Vela asks for bars: pages of the past over REST, and live ones over the stream.
import type { BarRange, DataProvider } from '@luxalgo/vela'
import {
    barOf,
    barsOf,
    type ChartBar,
    type Feed,
    History,
    LateError,
    type LiveStream,
} from '@traderspost/accounts'
import type {
    BarSessionChoice,
    TickerAssetClass,
    TradersPostClient,
} from '@traderspost/sdk'
import { TIMEFRAMES } from './market.ts'
import type { ChartLink } from './status.ts'

/** How often the newest bars are read of a broker without a stream of them. */
const READ_AGAIN_MS = 5_000

/** What is read, or a failure when that takes longer than `wait`. Null waits as long as it takes. */
async function inTime<T>(reading: Promise<T>, wait: number | null): Promise<T> {
    if (wait === null) {
        return reading
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    const late = new Promise<never>((_, reject) => {
        timer = setTimeout(
            () => reject(new LateError('The broker took too long.')),
            wait,
        )
    })
    try {
        return await Promise.race([reading, late])
    } finally {
        clearTimeout(timer)
    }
}

export interface ChartProvider extends DataProvider {
    /** What was read may have gaps since: a chart that is shown again starts over. */
    forget: () => void
}

/** A feed of bars in one kind of stock hours. */
export function providerOf(
    client: TradersPostClient,
    stream: LiveStream,
    feed: Feed,
    session: BarSessionChoice,
    {
        onBar: told,
        onLink,
        onFailure,
        patience,
        assetClassOf,
    }: {
        onBar: (bar: ChartBar) => void
        onLink: (link: ChartLink) => void
        /** The chart has no bars at all. */
        onFailure: (error: unknown) => void
        /** How long the first bars may take, or null for as long as it takes. */
        patience: () => number | null
        /** Vela hands a provider the symbol alone. */
        assetClassOf: (symbol: string) => TickerAssetClass | undefined
    },
): ChartProvider {
    const histories = new Map<string, History>()
    let isFailed = false
    const timeframeOf = (name: string) => TIMEFRAMES[name] ?? '5m'
    const historyOf = (symbol: string, timeframe: string): History => {
        const key = `${symbol}|${timeframe}`
        const history =
            histories.get(key) ??
            new History(asked =>
                barsOf(client, feed, {
                    symbol,
                    assetClass: assetClassOf(symbol),
                    timeframe: timeframeOf(timeframe),
                    session,
                    ...asked,
                }),
            )
        histories.set(key, history)

        return history
    }

    return {
        forget: () => histories.clear(),
        info: () => ({
            name: feed.label,
            capabilities: { enumerate: false, stream: true, symbolInfo: false },
        }),
        getBars: async (symbol, timeframe, range: BarRange) => {
            const history = historyOf(symbol, timeframe)
            try {
                const bars = await inTime(
                    history.read(range),
                    history.bars.size === 0 ? patience() : null,
                )
                isFailed = false

                return bars
            } catch (error) {
                // An older page that fails leaves the chart that is there.
                if (history.bars.size === 0) {
                    isFailed = true
                    onFailure(error)
                }
                throw error
            }
        },
        subscribe: (symbol, timeframe, onBar) => {
            // There is nothing to go on from. Trying again starts both over.
            if (isFailed) {
                return () => {}
            }
            const history = historyOf(symbol, timeframe)
            let isStopped = false
            const take = (bar: ChartBar) => {
                history.keep(bar)
                // A read can end after another symbol was chosen, and its price is not that of the new one.
                if (isStopped) {
                    return
                }
                onBar(bar)
                told(bar)
            }
            const catchUp = async () => (await history.newest()).forEach(take)
            let timer: ReturnType<typeof setInterval> | undefined
            const readAgain = () => {
                onLink('polled')
                timer ??= setInterval(
                    () => catchUp().catch(console.error),
                    READ_AGAIN_MS,
                )
            }
            if (
                feed.account !== undefined &&
                !stream.charting.has(feed.account)
            ) {
                readAgain()

                return () => {
                    isStopped = true
                    clearInterval(timer)
                }
            }
            let hasGap = false
            const stop = stream.bars(
                feed,
                { symbol, timeframe: timeframeOf(timeframe), session },
                bar => take(barOf(bar)),
                link => {
                    if (link === 'refused') {
                        readAgain()

                        return
                    }
                    onLink(link)
                    hasGap ||= link === 'lost' || link === 'elsewhere'
                    if (hasGap && link === 'live') {
                        // What happened meanwhile is only in the history.
                        hasGap = false
                        catchUp().catch(console.error)
                    }
                },
            )

            return () => {
                isStopped = true
                stop()
                clearInterval(timer)
            }
        },
    }
}
