import type { ChartTools, IndicatorChoice } from '@traderspost/chart'
import { useEffect, useId, useRef, useState } from 'react'
import { Button, CloseButton } from './Button.tsx'
import { Dialog } from './Dialog.tsx'
import { cx, FIELD, HEADER, PART, ROW, TITLE } from './looks.ts'
import { useStore } from './use-store.ts'

/** Those most people look for, before they typed anything. */
const POPULAR = [
    'volume',
    'sma',
    'ema',
    'vwap',
    'rsi',
    'macd',
    'bollinger-bands',
    'supertrend',
    'atr',
]

/** Adds an indicator to a chart, and lists those on it. */
export function IndicatorDialog({
    tools,
    onClose,
}: {
    /** `tools` of the chart. */
    tools: ChartTools
    onClose: () => void
}) {
    useStore(tools)
    const id = useId()
    const [all, setAll] = useState<IndicatorChoice[]>([])
    const [typed, setTyped] = useState('')
    const search = useRef<HTMLInputElement>(null)
    useEffect(() => search.current?.focus(), [])
    useEffect(() => {
        let isOpen = true
        tools.choices().then(choices => isOpen && setAll(choices))

        return () => {
            isOpen = false
        }
    }, [tools])
    const words = typed.toLowerCase().split(/\s+/).filter(Boolean)
    const popular = POPULAR.flatMap(
        type => all.find(one => one.type === type) ?? [],
    )
    const found = all.filter(({ type, title }) => {
        const text = `${title} ${type}`.toLowerCase()

        return words.every(word => text.includes(word))
    })
    const list = (choices: IndicatorChoice[]) =>
        choices.map(({ type, title }) => (
            <button
                key={type}
                type="button"
                className={cx(ROW, 'tp:cursor-pointer tp:hover:border-edge')}
                onClick={() => tools.add(type)}
            >
                {title}
                <span className="tp:text-muted-foreground">Add</span>
            </button>
        ))

    return (
        <Dialog
            isLight
            aria-labelledby={id}
            className="tp:max-w-110"
            onClose={onClose}
        >
            <header className={HEADER}>
                <h2 id={id} className={TITLE}>
                    Indicators
                </h2>
                <CloseButton label="Close the indicators" onClick={onClose} />
            </header>
            {tools.indicators.length > 0 && (
                <>
                    <h3 className={PART}>On the chart</h3>
                    {tools.indicators.map(one => (
                        <div
                            key={one.id}
                            className={cx(ROW, 'tp:items-center')}
                        >
                            {one.title}
                            <span className="tp:flex tp:items-center tp:gap-2">
                                <Button
                                    size="small"
                                    aria-label={`${one.isHidden ? 'Show' : 'Hide'} ${one.title}`}
                                    onClick={() =>
                                        tools.hide(one.id, !one.isHidden)
                                    }
                                >
                                    {one.isHidden ? 'Show' : 'Hide'}
                                </Button>
                                <CloseButton
                                    label={`Remove ${one.title}`}
                                    className="tp:mr-0"
                                    onClick={() => tools.remove(one.id)}
                                />
                            </span>
                        </div>
                    ))}
                    <p className="tp:mx-0 tp:mt-1.5 tp:mb-0 tp:text-[13px] tp:text-muted-foreground">
                        The gear beside its name on the chart has its settings.
                    </p>
                </>
            )}
            <input
                ref={search}
                type="search"
                aria-label="Search the indicators"
                placeholder="Search the indicators"
                className={cx(FIELD, 'tp:mt-4.5')}
                value={typed}
                onChange={({ target }) => setTyped(target.value)}
            />
            {words.length === 0 && popular.length > 0 && (
                <>
                    <h3 className={PART}>Popular</h3>
                    {list(popular)}
                    <h3 className={PART}>All</h3>
                </>
            )}
            {list(found)}
            {all.length > 0 && found.length === 0 && (
                <p className="tp:text-muted-foreground">
                    No indicator has that name.
                </p>
            )}
            {tools.canRun() && <Script tools={tools} />}
        </Dialog>
    )
}

/** A script of the person's own, for an app that has an engine for it. */
function Script({ tools }: { tools: ChartTools }) {
    const [source, setSource] = useState('')
    const [why, setWhy] = useState('')

    return (
        <form
            onSubmit={async event => {
                event.preventDefault()
                const problem = await tools.addScript(source)
                setWhy(problem ?? '')
                if (problem === null) {
                    setSource('')
                }
            }}
        >
            <h3 className={PART}>A Pine script</h3>
            <textarea
                aria-label="Pine script"
                rows={5}
                spellCheck={false}
                className={cx(FIELD, 'tp:resize-y tp:font-mono')}
                value={source}
                onChange={({ target }) => setSource(target.value)}
            />
            <p role="status" className="tp:my-1.5 tp:text-[13px] tp:text-down">
                {why}
            </p>
            <Button type="submit" disabled={source.trim() === ''}>
                Add the script
            </Button>
        </form>
    )
}
