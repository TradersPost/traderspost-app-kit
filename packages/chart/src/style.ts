// How the prices are drawn, and on what scale.
import type { Vela } from '@luxalgo/vela'

export const CHART_STYLES = [
    ['candles', 'Candles'],
    ['hollow', 'Hollow candles'],
    ['heikinashi', 'Heikin Ashi'],
    ['bars', 'Bars'],
    ['line', 'Line'],
    ['stepline', 'Step line'],
    ['area', 'Area'],
    ['baseline', 'Baseline'],
    ['columns', 'Columns'],
] as const
export type ChartStyle = (typeof CHART_STYLES)[number][0]

export const CHART_SCALES = [
    ['price', 'Price'],
    ['log', 'Logarithmic'],
    ['percent', 'Percent'],
    ['indexed', 'Indexed to 100'],
] as const
export type ChartScale = (typeof CHART_SCALES)[number][0]

export const isStyle = (one: unknown): one is ChartStyle =>
    CHART_STYLES.some(([style]) => style === one)
export const isScale = (one: unknown): one is ChartScale =>
    CHART_SCALES.some(([scale]) => scale === one)

export function applyStyle(chart: Vela, style: ChartStyle): void {
    // Vela has hollow candles as candles without a body.
    const isHollow = style === 'hollow'
    chart.renderer.applyConfig({
        candles: { bodyVisible: !isHollow, borderVisible: isHollow },
    })
    chart.renderer.set('priceStyle', isHollow ? 'candles' : style)
}

export function applyScale(chart: Vela, scale: ChartScale): void {
    chart.renderer.set({
        logScale: scale === 'log',
        scaleMode: scale === 'log' ? 'price' : scale,
    })
}
