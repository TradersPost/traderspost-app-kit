// What a person can do with a chart besides trading on it: indicators, other symbols on it, how it looks, and replaying the past.
import {
    type DrawingTypeKey,
    type EngineFactory,
    getNativeIndicator,
    type IndicatorHandle,
    type TimelineMark,
    type Vela,
} from '@luxalgo/vela'
import {
    type Instrument,
    readStored,
    Store,
    writeStored,
} from '@traderspost/accounts'
import {
    type Compared,
    chartIn,
    type Inputs,
    isRecord,
    type KeptIndicator,
} from './chart-kept.ts'
import { DrawingKeeper } from './drawings.ts'
import { type Market, TIMEFRAMES } from './market.ts'
import { pictureOf } from './picture.ts'
import { Replay } from './replay.ts'
import {
    applyScale,
    applyStyle,
    type ChartScale,
    type ChartStyle,
} from './style.ts'

/** The settings of indicators the person saved to use again. */
const PRESETS = 'traderspost-indicator-presets'
/** What the kit draws itself, as the trades. */
export const OWN_LAYER = 'traderspost-'
const COMPARE = 'compare'
const COMPARE_COLORS = ['#f59e0b', '#a78bfa', '#ec4899', '#14b8a6', '#eab308']

const EDITS = [
    'indicator:added',
    'indicator:removed',
    'indicator:inputs',
    'indicator:visibility',
] as const

export interface ChartToolsOptions {
    /** Under what it remembers how the chart is set up, or null to forget that. Two charts of one page need two. */
    key?: string | null
    /** What runs scripts, by their language, as `{ pine: () => new PineEngine() }` of `@luxalgo/vela-pinets`. */
    engines?: Record<string, EngineFactory>
    /** What to mark on the time axis for a symbol, as its earnings and dividends, from a source of your own. */
    marksOf?: (ticker: Instrument) => Promise<TimelineMark[]>
}

/** One that can be added. */
export interface IndicatorChoice {
    type: string
    title: string
    /** Whether one more of it can be added when it is there. */
    isMultiple: boolean
}

/** One that is on the chart. */
export interface ShownIndicator {
    id: string
    title: string
    isHidden: boolean
}

export class ChartTools extends Store {
    readonly replay = new Replay()
    style: ChartStyle
    scale: ChartScale
    /** Vela's own chart, for what is not here, or null while the page has none. */
    vela: Vela | null = null
    #market: Market
    #key: string | null
    #engines: Record<string, EngineFactory>
    #marksOf: ChartToolsOptions['marksOf']
    #nameOf: (one: Compared) => string
    #drawings: DrawingKeeper | null = null
    #compared = new Map<string, Compared>()
    /** What can not be shown now, as a script without its engine. It is kept for when it can. */
    #unknown: KeptIndicator[] = []
    #scaleBefore: ChartScale | null = null
    #marked = ''

    constructor({
        market,
        nameOf,
        key = 'traderspost-chart',
        engines = {},
        marksOf,
    }: ChartToolsOptions & {
        market: Market
        /** The name Vela asks for the bars of a symbol by. */
        nameOf: (one: Compared) => string
    }) {
        super()
        this.#market = market
        this.#nameOf = nameOf
        this.#key = key
        this.#engines = engines
        this.#marksOf = marksOf
        const { style, scale } = this.#kept()
        this.style = style
        this.scale = scale
    }

    #kept(): ReturnType<typeof chartIn> {
        return chartIn(this.#key === null ? null : readStored(this.#key))
    }

    /** The chart does this itself, once it is drawn. */
    addTo(chart: Vela): void {
        this.vela = chart
        const { style, scale, scaleBefore, indicators, compared } = this.#kept()
        this.style = style
        this.scale = scale
        this.#scaleBefore = scaleBefore
        applyStyle(chart, style)
        applyScale(chart, scale)
        for (const [language, engine] of Object.entries(this.#engines)) {
            chart.registerEngine(language, engine())
        }
        const presets = readStored(PRESETS)
        if (isRecord(presets)) {
            chart.indicatorPresets.set(presets)
        }
        this.#unknown = []
        for (const one of indicators) {
            this.#restore(chart, one)
        }
        for (const one of compared) {
            this.#compare(chart, one, one.inputs)
        }
        for (const name of EDITS) {
            chart.on(name, () => this.#keep())
        }
        chart.on('indicator:presets', () => {
            if (this.#key !== null) {
                writeStored(PRESETS, chart.indicatorPresets.get())
            }
        })
        // The changes of a drawing are told so that its undo buttons know.
        chart.on('drawing:created', () => this.changed())
        chart.on('drawing:edited', () => this.changed())
        chart.on('drawing:removed', () => this.changed())
        chart.on('drawing:history', () => this.changed())
        chart.on('drawing:replaced', () => this.changed())
        if (this.#key !== null) {
            this.#drawings = new DrawingKeeper(chart, () => this.#market.ticker)
        }
        this.replay.addTo(chart)
        this.changed()
    }

    /** The chart is about to go. */
    leave(): void {
        this.vela = null
        this.#drawings?.stop()
        this.#drawings = null
        this.#compared.clear()
        this.#marked = ''
        this.replay.addTo(null)
        this.changed()
    }

    /** Another symbol or feed is charted. */
    follow(): void {
        for (const handle of this.vela?.indicators() ?? []) {
            const one = this.#compared.get(handle.id)
            if (one !== undefined) {
                const name = this.#nameOf(one)
                if (this.#inputsOf(handle).symbol !== name) {
                    handle.setInput('symbol', name)
                }
            }
        }
        this.#mark().catch(console.error)
    }

    async #mark(): Promise<void> {
        const { vela } = this
        const { ticker } = this.#market
        const wanted = `${ticker.assetClass} ${ticker.symbol}`
        if (
            vela === null ||
            this.#marksOf === undefined ||
            wanted === this.#marked
        ) {
            return
        }
        this.#marked = wanted
        vela.marks.clear()
        const marks = await this.#marksOf(ticker)
        if (this.#marked === wanted && this.vela === vela) {
            vela.marks.set(marks)
        }
    }

    setStyle(style: ChartStyle): void {
        this.style = style
        if (this.vela !== null) {
            applyStyle(this.vela, style)
        }
        this.#keep()
    }

    setScale(scale: ChartScale): void {
        this.scale = scale
        this.#scaleBefore = null
        if (this.vela !== null) {
            applyScale(this.vela, scale)
        }
        this.#keep()
    }

    /** All that can be added, by name. */
    async choices(): Promise<IndicatorChoice[]> {
        const all = (await this.vela?.availableNativeIndicators()) ?? []

        return all
            .filter(
                ({ type, supported }) =>
                    supported && !type.startsWith(OWN_LAYER),
            )
            .map(({ type, title, multiInstance = false }) => ({
                type,
                title,
                isMultiple: multiInstance,
            }))
            .sort((a, b) => a.title.localeCompare(b.title))
    }

    get #handles(): IndicatorHandle[] {
        return (this.vela?.indicators() ?? []).filter(
            ({ nativeType }) => nativeType?.startsWith(OWN_LAYER) !== true,
        )
    }

    /** The indicators on the chart. Their settings open with the gear beside their name on it. */
    get indicators(): ShownIndicator[] {
        return this.#handles
            .filter(({ nativeType }) => nativeType !== COMPARE)
            .map(({ id, title, visible }) => ({
                id,
                title,
                isHidden: !visible,
            }))
    }

    add(type: string): void {
        this.vela?.addNativeIndicator(type, { presetDefault: true })
        this.#keep()
    }

    /** Whether there is something that runs scripts of this language. */
    canRun(language = 'pine'): boolean {
        return Object.hasOwn(this.#engines, language)
    }

    /** Adds a script when it runs, and else gives why it does not. */
    async addScript(source: string, language = 'pine'): Promise<string | null> {
        if (this.vela === null || !this.canRun(language)) {
            return `Nothing here runs ${language} scripts.`
        }
        const { error } = await this.vela.runIndicator(source, { language })
        this.#keep()

        return error?.message ?? null
    }

    /** Takes an indicator or a compared symbol off the chart. */
    remove(id: string): void {
        this.vela
            ?.indicators()
            .find(one => one.id === id)
            ?.remove()
        this.#keep()
    }

    hide(id: string, isHidden: boolean): void {
        this.vela
            ?.indicators()
            .find(one => one.id === id)
            ?.setVisible(!isHidden)
        this.#keep()
    }

    /** The symbols that are compared with the charted one, and the color of each. */
    get compared(): (Compared & { id: string; color: string })[] {
        return this.#handles.flatMap(handle => {
            const one = this.#compared.get(handle.id)

            return one === undefined
                ? []
                : [
                      {
                          ...one,
                          id: handle.id,
                          color: String(this.#inputsOf(handle).color ?? ''),
                      },
                  ]
        })
    }

    /** Draws another symbol as a line, both in percent. */
    compare({ symbol, assetClass }: Compared): void {
        const { vela, scale } = this
        const isThere = [this.#market.ticker, ...this.compared].some(
            one => one.symbol === symbol && one.assetClass === assetClass,
        )
        if (vela === null || isThere) {
            return
        }
        const used = new Set(this.compared.map(({ color }) => color))
        const color =
            COMPARE_COLORS.find(one => !used.has(one)) ?? COMPARE_COLORS[0]
        this.#compare(vela, { symbol, assetClass }, { color: color as string })
        if (scale !== 'percent') {
            this.setScale('percent')
            this.#scaleBefore = scale
        }
        this.#keep()
    }

    /** The person draws one next: a line, or any other tool of Vela. */
    draw(tool: DrawingTypeKey): void {
        this.vela?.drawings.setTool(tool)
    }

    undo(): void {
        this.vela?.drawings.undo()
        this.changed()
    }

    redo(): void {
        this.vela?.drawings.redo()
        this.changed()
    }

    /** Whether a change of the drawings can be taken back, or done again. */
    get canUndo(): boolean {
        return this.vela?.drawings.canUndo() ?? false
    }

    get canRedo(): boolean {
        return this.vela?.drawings.canRedo() ?? false
    }

    /** The chart with its symbol above it. Your trades are not on it. Null while there is none. */
    picture(): HTMLCanvasElement | null {
        const { ticker, timeframe } = this.#market

        return this.vela === null || ticker === undefined
            ? null
            : pictureOf(
                  this.vela,
                  this.#market,
                  TIMEFRAMES[timeframe] ?? timeframe,
              )
    }

    /** Downloads the picture. */
    savePicture(): void {
        const link = document.createElement('a')
        const url = this.picture()?.toDataURL('image/png')
        if (url !== undefined) {
            link.href = url
            link.download = `${this.#market.ticker.symbol} ${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}.png`
            link.click()
        }
    }

    #restore(chart: Vela, one: KeptIndicator): void {
        const { type, source, language = 'pine', title, inputs, isHidden } = one
        const isKnown =
            source === undefined
                ? type !== undefined && getNativeIndicator(type) !== undefined
                : this.canRun(language)
        if (!isKnown) {
            this.#unknown.push(one)

            return
        }
        const handle =
            source === undefined
                ? chart.addNativeIndicator(type as string, {
                      inputs: inputs ?? {},
                  })
                : chart.addIndicator(source, {
                      language,
                      inputs: inputs ?? {},
                      ...(title === undefined ? {} : { title }),
                  })
        if (isHidden) {
            handle.setVisible(false)
        }
    }

    #compare(chart: Vela, one: Compared, inputs: Inputs = {}): void {
        const { symbol, assetClass } = one
        const handle = chart.addNativeIndicator(COMPARE, {
            inputs: { ...inputs, symbol: this.#nameOf(one) },
        })
        this.#compared.set(handle.id, { symbol, assetClass })
    }

    /** Only what the person changed, so that a better default of a later version reaches them. */
    #inputsOf({ id, nativeType, inputs }: IndicatorHandle): Inputs {
        const now = this.vela?.indicatorPresets.capture(id)?.inputs ?? {}
        const start =
            nativeType === undefined
                ? Object.fromEntries(inputs.map(one => [one.key, one.defval]))
                : (getNativeIndicator(nativeType)?.defaultInputs() ?? {})

        return Object.fromEntries(
            Object.entries(now).filter(
                ([key, value]) =>
                    JSON.stringify(value) !== JSON.stringify(start[key]),
            ),
        ) as Inputs
    }

    #keep(): void {
        // The person took the last one away on the chart itself.
        if (this.#scaleBefore !== null && this.compared.length === 0) {
            const before = this.#scaleBefore
            this.setScale(before)

            return
        }
        if (this.vela !== null && this.#key !== null) {
            const { style, scale } = this
            writeStored(this.#key, {
                style,
                scale,
                scaleBefore: this.#scaleBefore,
                indicators: [
                    ...this.#handles
                        .filter(({ nativeType }) => nativeType !== COMPARE)
                        .map(handle => ({
                            ...(handle.source === undefined
                                ? { type: handle.nativeType }
                                : {
                                      source: handle.source,
                                      language: handle.language,
                                      title: handle.title,
                                  }),
                            inputs: this.#inputsOf(handle),
                            isHidden: !handle.visible,
                        })),
                    ...this.#unknown,
                ],
                compared: this.compared.map(
                    ({ id, color, symbol, assetClass }) => {
                        const handle = this.#handles.find(one => one.id === id)
                        const { symbol: _, ...inputs } =
                            handle === undefined ? {} : this.#inputsOf(handle)

                        return {
                            symbol,
                            assetClass,
                            inputs: { color, ...inputs },
                        }
                    },
                ),
            })
        }
        this.changed()
    }
}
