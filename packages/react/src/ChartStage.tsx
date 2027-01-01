import { type Problem, statusText, type TradingChart } from '@traderspost/chart'
import { type ReactNode, useEffect, useReducer, useRef } from 'react'
import { ReplayBar } from './ReplayBar.tsx'
import { useStore } from './use-store.ts'

/** The place of the chart. Vela draws in it, and React leaves it alone. It is as large as what it is in. */
export function ChartStage({
    chart,
    toolbar,
}: {
    chart: TradingChart
    /** What is above the chart, also in full screen: a `ChartToolbar`. */
    toolbar?: ReactNode
}) {
    const { status } = chart
    useStore(status)
    const place = useRef<HTMLDivElement>(null)
    useEffect(
        () => (place.current === null ? undefined : chart.mount(place.current)),
        [chart],
    )
    const { problem, isLoadingOlder } = status

    return (
        <div className="tp-stage">
            {toolbar}
            <div className="tp-stage-place">
                <div ref={place} className="tp-stage-chart" />
                {isLoadingOlder && (
                    <div className="tp-stage-older" role="status">
                        Loading older bars
                    </div>
                )}
                <ReplayBar replay={chart.tools.replay} />
                {problem !== null && (
                    <ProblemText
                        problem={problem}
                        onRetry={() => chart.retry()}
                    />
                )}
            </div>
        </div>
    )
}

/** Instead of a chart that cannot be shown: what is wrong and what to do about it. */
const ProblemText = ({
    problem: { title, text, canRetry },
    onRetry,
}: {
    problem: Problem
    onRetry: () => void
}) => (
    <div className="tp-stage-problem" role="alert">
        <h1>{title}</h1>
        <p>{text}</p>
        {canRetry && (
            <button type="button" onClick={onRetry}>
                Try again
            </button>
        )}
    </div>
)

/** A market opens and closes without a message. */
const LOOK_AGAIN_MS = 15_000

/** How the chart stands, in words and as the `kind` of a `StatusLight`. */
export function useChartStatus({
    status,
    market,
    quote,
    tools: { replay },
}: TradingChart): ReturnType<typeof statusText> {
    useStore(status)
    useStore(market)
    useStore(quote)
    useStore(replay)
    const [, lookAgain] = useReducer((count: number) => count + 1, 0)
    useEffect(() => {
        const timer = setInterval(lookAgain, LOOK_AGAIN_MS)

        return () => clearInterval(timer)
    }, [])

    // Whether the market is open now says nothing about the day that is shown.
    return replay.state === 'on'
        ? ['Replay', '']
        : statusText(status.link, market, quote)
}
