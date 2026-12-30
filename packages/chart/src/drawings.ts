// What the person draws on a chart, kept with the symbol it was drawn on.
import type { Vela } from '@luxalgo/vela'
import {
    type Instrument,
    onStored,
    readStored,
    writeStored,
} from '@traderspost/accounts'
import { isRecord } from './chart-kept.ts'

const EDITS = [
    'drawing:created',
    'drawing:edited',
    'drawing:removed',
    'drawing:history',
    'drawing:groups',
] as const
/** What the next drawing of each tool starts from, and the styles the person saved. */
const TOOLS = 'traderspost-drawing-tools'

/** All that are on the page: two charts can show the same symbol. */
const keepers = new Set<DrawingKeeper>()

export class DrawingKeeper {
    #chart: Vela
    #ticker: () => Pick<Instrument, 'symbol' | 'assetClass'>
    /** Whose drawings are on the chart, or empty while they are not there yet. */
    #key = ''
    #stopStored = () => {}
    #stops: (() => void)[]

    constructor(
        chart: Vela,
        ticker: () => Pick<Instrument, 'symbol' | 'assetClass'>,
    ) {
        this.#chart = chart
        this.#ticker = ticker
        const { drawings } = chart
        drawings.setClearOnSymbolChange(true)
        const tools = readStored(TOOLS)
        if (isRecord(tools)) {
            drawings
                .setToolDefaults((tools.defaults ?? {}) as never)
                .setToolTemplates((tools.templates ?? {}) as never)
        }
        const keepTools = () =>
            writeStored(TOOLS, {
                defaults: drawings.toolDefaults(),
                templates: drawings.toolTemplates(),
            })
        this.#stops = [
            ...EDITS.map(name => chart.on(name, () => this.#keep())),
            chart.on('drawing:defaults', keepTools),
            chart.on('drawing:templates', keepTools),
            // Vela takes them away when another symbol is on its way.
            chart.on('drawing:replaced', ({ cause }) => {
                if (cause === 'symbol') {
                    this.#key = ''
                }
            }),
            chart.on('load:end', ({ bars }) => {
                if (bars > 0 && this.#key !== this.#wanted) {
                    this.#load()
                }
            }),
        ]
        keepers.add(this)
    }

    stop(): void {
        keepers.delete(this)
        this.#stopStored()
        for (const stop of this.#stops) {
            stop()
        }
    }

    get #wanted(): string {
        const { symbol, assetClass } = this.#ticker()

        return `traderspost-drawings ${assetClass} ${symbol}`
    }

    #load(): void {
        this.#stopStored()
        this.#key = this.#wanted
        this.#stopStored = onStored(this.#key, () => this.#show())
        this.#show()
    }

    #show(): void {
        this.#chart.drawings.fromJSON(readStored(this.#key))
    }

    #keep(): void {
        if (this.#key === '') {
            return
        }
        const { drawings } = this.#chart
        writeStored(
            this.#key,
            drawings.all().length === 0 ? null : drawings.toJSON(),
        )
        for (const other of keepers) {
            if (other !== this && other.#key === this.#key) {
                other.#chart.drawings.fromJSON(drawings.toJSON())
            }
        }
    }
}
