import type { Vela } from '@luxalgo/vela'
import type { Market } from './market.ts'

const HEAD = 34

/** The chart as a picture, with what it shows above it. Null while there is none. */
export function pictureOf(
    chart: Vela,
    { ticker, feed }: Pick<Market, 'ticker' | 'feed'>,
    timeframe: string,
): HTMLCanvasElement | null {
    const shot = chart.renderer.screenshotCanvas()
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (shot === null || ctx === null) {
        return null
    }
    const dpr = devicePixelRatio || 1
    canvas.width = shot.width
    canvas.height = shot.height + HEAD * dpr
    const { layout } = (chart.renderer.getConfig() ?? {}) as {
        layout?: { background?: unknown; textColor?: unknown }
    }
    const colorOr = (one: unknown, other: string) =>
        typeof one === 'string' ? one : other
    ctx.fillStyle = colorOr(layout?.background, '#0e141a')
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(shot, 0, HEAD * dpr)
    ctx.scale(dpr, dpr)
    ctx.fillStyle = colorOr(layout?.textColor, '#8e9dac')
    ctx.textBaseline = 'middle'
    ctx.font = '600 14px system-ui, sans-serif'
    const name = `${ticker.symbol} · ${timeframe}`
    ctx.fillText(name, 12, HEAD / 2)
    const after = 24 + ctx.measureText(name).width
    ctx.font = '12px system-ui, sans-serif'
    ctx.fillText(
        `${feed.label} · ${new Date().toLocaleString()} · Chart by Vela`,
        after,
        HEAD / 2,
    )

    return canvas
}
