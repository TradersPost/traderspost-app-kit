import type { Vela } from '@luxalgo/vela'
import { PAGE_BARS } from '@traderspost/accounts'

/** From one moment to another, in milliseconds. */
export interface Range {
    from: number
    to: number
}

/** Vela loads as many bars as it is asked for and no more, so a chart scrolled near its first bar is asked for more of them. */
export function loadOlderOnScroll(
    chart: Vela,
    told: (isLoading: boolean) => void,
): { reset: () => void; reach: (range: Range) => void } {
    let first: number | null = null
    let isAtStart = false
    let isLoading = false
    /** What is waited for: the bars go back to it page by page. */
    let wanted: Range | null = null
    const load = (visibleRange: Range, count = PAGE_BARS) => {
        isLoading = true
        told(true)
        chart.setMarket({
            bars: (chart.market.bars ?? PAGE_BARS) + count,
            visibleRange,
        })
    }
    chart.on('history:complete', ({ reason, oldestTime }) => {
        isAtStart = reason === 'genesis' || (isLoading && oldestTime === first)
        first = oldestTime
        isLoading = false
        told(false)
        if (wanted !== null) {
            const range = wanted
            wanted = null
            reach(range)
        }
    })
    const reach = (range: Range) => {
        if (first === null || (first > range.from && !isAtStart)) {
            wanted = range
            if (first !== null && !isLoading) {
                // The further back, the larger the steps.
                load(range, chart.market.bars)
            }
        } else {
            chart.setVisibleRange(range)
        }
    }
    chart.on('viewport:changed', ({ from, to }) => {
        const isNear = first !== null && from < first + (to - from) / 2
        if (!isNear || isAtStart || isLoading || chart.replay.state.active) {
            return
        }
        load({ from, to })
    })

    return {
        /** Another market is charted: nothing is known of its bars yet. */
        reset: () => {
            first = null
            isAtStart = false
            isLoading = false
            wanted = null
            told(false)
        },
        reach,
    }
}
