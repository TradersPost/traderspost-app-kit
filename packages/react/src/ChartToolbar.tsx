import type { Account, Instrument } from '@traderspost/accounts'
import {
    CHART_SCALES,
    CHART_STYLES,
    type ChartScale,
    type ChartStyle,
    type TradingChart,
} from '@traderspost/chart'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Button } from './Button.tsx'
import { CompareDialog } from './CompareDialog.tsx'
import { IndicatorDialog } from './IndicatorDialog.tsx'
import { BAR_SELECT } from './looks.ts'
import { ShortcutDialog } from './ShortcutDialog.tsx'
import { useStore } from './use-store.ts'

const UNDO = 'M6 3 3 6l3 3M3 6h6.5a3.5 3.5 0 0 1 0 7H7'
const REDO = 'm10 3 3 3-3 3M13 6H6.5a3.5 3.5 0 0 0 0 7H9'
const PICTURE =
    'M2 5.5h2.7L6 3.5h4l1.3 2H14v7.5H2zM8 11.2a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6'
const FULL = 'M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10'

/** What the keys work in, and what fills the screen. */
const AROUND = '.tp-charts, .tp-stage'

/** What a person can do with the chart. Give it to `ChartStage` or `ChartGridView` as its `toolbar`: then it is there in full screen too. */
export function ChartToolbar({
    chart,
    find,
    onPicture,
    children,
}: {
    chart: TradingChart
    /** `find` of a `SymbolSearch`, for the symbols to compare. */
    find: (text: string, account: Account) => Promise<Instrument[]>
    /** Gets the picture of the chart. Without it the browser downloads it, which a web view in an app on a phone does not do. */
    onPicture?: (picture: HTMLCanvasElement) => void
    /** What your app has before the rest, as the timeframes. */
    children?: ReactNode
}) {
    const { tools, market } = chart
    useStore(tools)
    useStore(tools.replay)
    useStore(market)
    const [open, setOpen] = useState<
        'indicators' | 'compare' | 'shortcuts' | null
    >(null)
    const bar = useRef<HTMLDivElement>(null)
    const { replay } = tools
    const replayed = () =>
        replay.state === 'off' ? replay.pick() : replay.stop()
    const savePicture = () => {
        if (onPicture === undefined) {
            tools.savePicture()

            return
        }
        const picture = tools.picture()
        if (picture !== null) {
            onPicture(picture)
        }
    }
    const fillScreen = () => {
        const stage = bar.current?.closest(AROUND)
        const done =
            document.fullscreenElement === null
                ? stage?.requestFullscreen?.()
                : document.exitFullscreen()
        done?.catch(console.warn)
    }
    const onKey = useRef<(event: KeyboardEvent) => void>(() => {})
    onKey.current = event => {
        const does = keyOf(event, {
            isReplaying: replay.state === 'on',
            indicators: () => setOpen('indicators'),
            compare: () => setOpen('compare'),
            shortcuts: () => setOpen('shortcuts'),
            picture: savePicture,
            fillScreen,
            replay: replayed,
            play: () => replay.toggle(),
            step: () => replay.step(),
            draw: tool => tools.draw(tool),
            undo: () => tools.undo(),
            redo: () => tools.redo(),
        })
        if (does !== null) {
            event.preventDefault()
            // Vela takes the same event for its own keys after this.
            event.stopPropagation()
            does()
        }
    }
    useEffect(() => {
        const stage = bar.current?.closest<HTMLElement>(AROUND)
        const pressed = (event: KeyboardEvent) => onKey.current(event)
        stage?.addEventListener('keydown', pressed, true)

        return () => stage?.removeEventListener('keydown', pressed, true)
    }, [])
    const close = () => setOpen(null)

    return (
        <>
            <div
                ref={bar}
                className="tp-tools"
                role="toolbar"
                aria-label="Chart"
            >
                {children}
                <select
                    aria-label="Chart type"
                    className={BAR_SELECT}
                    value={tools.style}
                    onChange={({ target }) =>
                        tools.setStyle(target.value as ChartStyle)
                    }
                >
                    {CHART_STYLES.map(([style, name]) => (
                        <option key={style} value={style}>
                            {name}
                        </option>
                    ))}
                </select>
                <select
                    aria-label="Scale"
                    className={BAR_SELECT}
                    value={tools.scale}
                    onChange={({ target }) =>
                        tools.setScale(target.value as ChartScale)
                    }
                >
                    {CHART_SCALES.map(([scale, name]) => (
                        <option key={scale} value={scale}>
                            {name}
                        </option>
                    ))}
                </select>
                <Tool onClick={() => setOpen('indicators')}>Indicators</Tool>
                <Tool onClick={() => setOpen('compare')}>Compare</Tool>
                <Tool isOn={replay.state !== 'off'} onClick={replayed}>
                    Replay
                </Tool>
                <Tool
                    name="Undo the drawing"
                    icon={UNDO}
                    isOff={!tools.canUndo}
                    onClick={() => tools.undo()}
                />
                <Tool
                    name="Redo the drawing"
                    icon={REDO}
                    isOff={!tools.canRedo}
                    onClick={() => tools.redo()}
                />
                <Tool
                    name="Save a picture"
                    icon={PICTURE}
                    onClick={savePicture}
                />
                {/* An iPhone has it only for videos. */}
                {document.fullscreenEnabled !== false && (
                    <Tool name="Full screen" icon={FULL} onClick={fillScreen} />
                )}
                <Tool
                    name="Keyboard shortcuts"
                    onClick={() => setOpen('shortcuts')}
                >
                    ?
                </Tool>
            </div>
            {open === 'indicators' && (
                <IndicatorDialog tools={tools} onClose={close} />
            )}
            {open === 'compare' && (
                <CompareDialog
                    tools={tools}
                    account={market.account}
                    find={find}
                    onClose={close}
                />
            )}
            {open === 'shortcuts' && <ShortcutDialog onClose={close} />}
        </>
    )
}

const Tool = ({
    name,
    icon,
    isOn,
    isOff = false,
    onClick,
    children,
}: {
    /** For one without words. */
    name?: string
    icon?: string
    /** For one that stays on. */
    isOn?: boolean
    isOff?: boolean
    onClick: () => void
    children?: ReactNode
}) => (
    <Button
        look="bare"
        size="none"
        title={name}
        aria-label={name}
        aria-pressed={isOn}
        disabled={isOff}
        className="tp:flex-none tp:rounded-md tp:px-2 tp:py-1 tp:aria-pressed:text-accent tp:max-phone:px-2.5 tp:max-phone:py-2"
        onClick={onClick}
    >
        {icon === undefined ? (
            children
        ) : (
            <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d={icon} />
            </svg>
        )}
    </Button>
)

/** What a key does, or null for one that is not of the chart. */
function keyOf(
    event: KeyboardEvent,
    does: Record<
        | 'indicators'
        | 'compare'
        | 'shortcuts'
        | 'picture'
        | 'fillScreen'
        | 'replay'
        | 'play'
        | 'step'
        | 'undo'
        | 'redo',
        () => void
    > & {
        isReplaying: boolean
        draw: (tool: 'trendline' | 'hline' | 'vline') => void
    },
): (() => void) | null {
    const { target, key, code, altKey, ctrlKey, metaKey, shiftKey } = event
    const isTyped =
        target instanceof Element &&
        target.closest('input, textarea, select, dialog, [contenteditable]') !==
            null
    if (isTyped) {
        return null
    }
    if (ctrlKey || metaKey) {
        return code !== 'KeyZ' || altKey
            ? null
            : shiftKey
              ? does.redo
              : does.undo
    }
    if (altKey) {
        // By its place: on a Mac Alt types another letter.
        const byCode: Record<string, () => void> = {
            KeyC: does.compare,
            KeyS: does.picture,
            KeyR: does.replay,
            KeyT: () => does.draw('trendline'),
            KeyH: () => does.draw('hline'),
            KeyV: () => does.draw('vline'),
            Enter: does.fillScreen,
        }

        return byCode[code] ?? null
    }
    const isOnButton =
        target instanceof Element && target.closest('button') !== null
    if (does.isReplaying && key === ' ' && !isOnButton) {
        return does.play
    }
    if (does.isReplaying && key === '.') {
        return does.step
    }

    return key === '/' ? does.indicators : key === '?' ? does.shortcuts : null
}
