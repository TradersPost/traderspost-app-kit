import {
    type ChartGrid,
    GRID_LAYOUTS,
    type GridLayout,
    TIMEFRAMES,
    type TradingChart,
} from '@traderspost/chart'
import type { ReactNode } from 'react'
import { ChartStage } from './ChartStage.tsx'
import { Check, Segments } from './Field.tsx'
import { WAY } from './looks.ts'
import { useStore } from './use-store.ts'

/** Ticks come faster than anyone reads. */
const DRAW_MS = 100

/** One chart or several of them, as a `ChartGrid` says. A click on one makes it the active one. */
export function ChartGridView({
    grid,
    toolbar,
}: {
    grid: ChartGrid
    /** What is above the charts, for the active one: a `ChartToolbar`. */
    toolbar?: (active: TradingChart) => ReactNode
}) {
    useStore(grid)
    const { charts, active, layout } = grid

    return (
        <div className="tp-charts">
            {toolbar?.(active)}
            <div className="tp-grid" data-layout={layout}>
                {charts.map((chart, index) => (
                    <div
                        // biome-ignore lint/suspicious/noArrayIndexKey: a chart keeps its place.
                        key={index}
                        className="tp-grid-one"
                        data-active={chart === active}
                        onPointerDownCapture={() => grid.activate(chart)}
                        onFocusCapture={() => grid.activate(chart)}
                    >
                        {charts.length > 1 && (
                            <Name
                                chart={chart}
                                isActive={chart === active}
                                onClick={() => grid.activate(chart)}
                            />
                        )}
                        <ChartStage chart={chart} />
                    </div>
                ))}
            </div>
        </div>
    )
}

function Name({
    chart: { market, quote },
    isActive,
    onClick,
}: {
    chart: TradingChart
    isActive: boolean
    onClick: () => void
}) {
    useStore(market)
    useStore(quote, DRAW_MS)
    const { text } = quote

    return (
        <button
            type="button"
            className="tp-grid-name"
            aria-pressed={isActive}
            onClick={onClick}
        >
            <b>{market.ticker.symbol}</b>
            <span>{TIMEFRAMES[market.timeframe] ?? market.timeframe}</span>
            {text !== null && (
                <>
                    <span>{text.price}</span>
                    <span className={WAY} data-way={text.way}>
                        {text.change}
                    </span>
                </>
            )}
        </button>
    )
}

const ICONS: Record<GridLayout, string> = {
    '1': 'M2 3h12v10H2z',
    '2h': 'M2 3h12v10H2zM8 3v10',
    '2v': 'M2 3h12v10H2zM2 8h12',
    '4': 'M2 3h12v10H2zM8 3v10M2 8h12',
}

/** How many charts there are, and whether they move together. */
export function GridSwitch({ grid }: { grid: ChartGrid }) {
    useStore(grid)

    return (
        <div className="tp:flex tp:flex-none tp:items-center tp:gap-3">
            <Segments
                label="Charts"
                name="grid-layout"
                value={grid.layout}
                options={GRID_LAYOUTS.map(([layout, name]) => [
                    layout,
                    <span key={layout} title={name}>
                        <svg
                            viewBox="0 0 16 16"
                            role="img"
                            aria-label={name}
                            className="tp:block tp:size-4 tp:fill-none tp:stroke-current tp:stroke-[1.5]"
                        >
                            <path d={ICONS[layout]} />
                        </svg>
                    </span>,
                ])}
                onChoose={layout => grid.setLayout(layout as GridLayout)}
            />
            {grid.layout !== '1' && (
                <Check
                    label="Move together"
                    checked={grid.isLinked}
                    onChange={({ target }) => grid.setLinked(target.checked)}
                />
            )}
        </div>
    )
}
