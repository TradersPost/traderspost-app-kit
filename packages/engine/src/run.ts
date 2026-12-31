import { Simulator } from './simulator.ts'
import {
    type Desk,
    type Inputs,
    type InputValue,
    type Strategy,
    valuesOf,
} from './strategy.ts'
import { summaryOf } from './summary.ts'
import type {
    Bar,
    EquityPoint,
    Fill,
    Instrument,
    Orders,
    Position,
    Result,
    Settings,
    Trade,
} from './types.ts'

export const SETTINGS: Settings = {
    capital: 100_000,
    size: { percentOfEquity: 100 },
    commission: { percent: 0 },
    slippage: 0,
    entries: 1,
    margin: 1,
    shortOfMoney: 'smaller',
    fillAt: 'next open',
    closes: 'oldest first',
}

/** A stock. */
export const INSTRUMENT: Omit<Instrument, 'symbol'> = {
    minMove: 0.01,
    pointValue: 1,
    quantityStep: 1,
}

export interface RunOptions {
    instrument: Partial<Instrument> & { symbol: string }
    /** What is left out is that of the strategy, then `SETTINGS`. */
    settings?: Partial<Settings>
    inputs?: Record<string, InputValue>
    /** Trades only from this moment on. The bars before it are for the indicators, which need some to start. */
    from?: number
}

/** What a bar changed. */
export interface Step {
    bar: Bar
    fills: Fill[]
    /** Those that closed. */
    trades: Trade[]
    equity: number
}

/** The orders of a strategy, which can keep them from the start. Before the first day of a run it can give some, and nobody takes them. */
function gated(orders: Orders, isTrading: () => boolean): Orders {
    const when =
        <Given extends unknown[]>(send: (...given: Given) => void) =>
        (...given: Given) => {
            if (isTrading()) {
                send(...given)
            }
        }

    return {
        enter: when((side, order) => orders.enter(side, order)),
        exit: when(order => orders.exit(order)),
        close: when(order => orders.close(order)),
        send: when(order => orders.send(order)),
        cancel: when(id => orders.cancel(id)),
        cancelAll: when(() => orders.cancelAll()),
    }
}

/** A strategy on its way through bars, whether they are past ones or come one by one. The same bars always give the same result. */
export class Run {
    readonly instrument: Instrument
    readonly settings: Settings
    readonly inputs: Record<string, InputValue>
    #name: string
    #simulator: Simulator
    #onBar: (bar: Bar) => void
    #from: number
    #bars: Bar[] = []
    /** Where the first bar with orders is, or -1. */
    #first = -1
    #equity: EquityPoint[] = []
    #barsOpen = 0
    #plots: Result['plots'] = {}
    #isBroke = false
    /** The bar that `move` is in, or null when the last one is closed. */
    #forming: number | null = null

    constructor(
        strategy: Strategy<Inputs>,
        { instrument, settings, inputs, from = -Infinity }: RunOptions,
    ) {
        this.instrument = { ...INSTRUMENT, ...instrument }
        this.settings = { ...SETTINGS, ...strategy.settings, ...settings }
        check(this.instrument, this.settings)
        this.inputs = valuesOf(strategy.inputs, inputs)
        this.#name = strategy.name
        this.#from = from
        const simulator = new Simulator(this.instrument, this.settings)
        this.#simulator = simulator
        const bars = this.#bars
        const plots = this.#plots
        let isStarting = true
        // What is taken out of the desk at the start would stay as it was then, without a word.
        const now = <Value>(name: string, value: Value): Value => {
            if (isStarting) {
                throw new Error(
                    `\`${name}\` changes with every bar. Read it when a bar has closed, as \`desk.${name}\`.`,
                )
            }

            return value
        }
        const desk: Desk = {
            inputs: this.inputs,
            instrument: this.instrument,
            orders: gated(
                simulator,
                () => this.#first !== -1 && !this.#isBroke,
            ),
            get position() {
                return now('position', simulator.position)
            },
            get equity() {
                return now('equity', simulator.equity)
            },
            get index() {
                return now('index', bars.length - 1)
            },
            get trades() {
                return now('trades', simulator.trades)
            },
            get open() {
                return now('open', simulator.open)
            },
            get waiting() {
                return now('waiting', simulator.waiting)
            },
            past: count => bars[bars.length - 1 - count],
            plot: (name, value) => {
                plots[name] ??= []
                plots[name].push({ time: bars.at(-1)?.time ?? 0, value })
            },
        }
        this.#onBar = strategy.start(desk)
        isStarting = false
    }

    get isBroke(): boolean {
        return this.#isBroke
    }

    get position(): Position {
        return this.#simulator.position
    }

    /** What the account is worth at the last price. */
    get equity(): number {
        return this.#simulator.equity
    }

    /**
     * The price of now, in the bar that opened at `time` and is not closed yet. The first one is its open. What waits is filled when the price
     * gets there, and the strategy is only asked when the bar closes, with `next`. Gives what filled.
     */
    move(time: number, price: number): Fill[] {
        if (!Number.isFinite(price)) {
            throw new Error('A price has to be a number.')
        }
        const simulator = this.#simulator
        const fills = simulator.fills.length
        if (this.#forming === null) {
            this.#mustFollow(time)
            this.#forming = time
            simulator.start(time, price)
        } else if (this.#forming === time) {
            simulator.go(price)
        } else {
            throw new Error('The bar before has to be closed first.')
        }

        return simulator.fills.slice(fills)
    }

    #mustFollow(time: number): void {
        const last = this.#bars.at(-1)
        if (last !== undefined && time <= last.time) {
            throw new Error(
                'The bars have to come in the order of their time, each once.',
            )
        }
    }

    /** Goes on with the next closed bar. Of the one that `move` was in, only the way to its close is left. */
    next(bar: Bar): Step {
        this.#mustFollow(bar.time)
        if (this.#forming !== null && this.#forming !== bar.time) {
            throw new Error('The bar before has to be closed first.')
        }
        if (
            ![bar.time, bar.open, bar.high, bar.low, bar.close].every(
                Number.isFinite,
            )
        ) {
            throw new Error('A bar needs a time and four prices.')
        }
        const simulator = this.#simulator
        const fills = simulator.fills.length
        const trades = simulator.trades.length
        this.#bars.push(bar)
        if (this.#first === -1 && bar.time >= this.#from) {
            this.#first = this.#bars.length - 1
        }
        if (this.#forming === null) {
            simulator.walk(bar)
        } else {
            simulator.go(bar.close)
            this.#forming = null
        }
        this.#onBar(bar)
        if (this.settings.fillAt === 'close') {
            simulator.settle()
        }
        const { equity } = simulator
        if (this.#first !== -1) {
            this.#equity.push({ time: bar.time, equity })
            this.#barsOpen += simulator.position.quantity > 0 ? 1 : 0
        }
        if (equity <= 0 && !this.#isBroke) {
            simulator.cancelAll()
            simulator.close({ id: 'broke' })
            simulator.settle()
            this.#isBroke = true
        }

        return {
            bar,
            fills: simulator.fills.slice(fills),
            trades: simulator.trades.slice(trades),
            equity,
        }
    }

    /** All of it up to the last bar. */
    result(): Result {
        const simulator = this.#simulator
        const bars = this.#first === -1 ? [] : this.#bars.slice(this.#first)
        const open = simulator.open

        return {
            strategy: this.#name,
            instrument: this.instrument,
            settings: this.settings,
            inputs: this.inputs,
            from: bars[0]?.time ?? 0,
            to: bars.at(-1)?.time ?? 0,
            bars: bars.length,
            trades: [...simulator.trades],
            open,
            fills: [...simulator.fills],
            refusals: [...simulator.refusals],
            equity: [...this.#equity],
            plots: this.#plots,
            isBroke: this.#isBroke,
            summary: summaryOf({
                capital: this.settings.capital,
                trades: simulator.trades,
                open,
                equity: this.#equity,
                bars,
                barsOpen: this.#barsOpen,
                maxDrawdown: simulator.maxDrawdown,
                maxDrawdownPercent: simulator.maxDrawdownPercent,
            }),
        }
    }
}

function check(instrument: Instrument, settings: Settings): void {
    const above = (name: string, value: number) => {
        if (!(value > 0 && Number.isFinite(value))) {
            throw new Error(`${name} has to be more than zero.`)
        }
    }
    const notBelow = (name: string, value: number) => {
        if (!(value >= 0 && Number.isFinite(value))) {
            throw new Error(`${name} cannot be less than zero.`)
        }
    }
    above('The minMove of the instrument', instrument.minMove)
    above('The pointValue of the instrument', instrument.pointValue)
    above('The quantityStep of the instrument', instrument.quantityStep)
    above('The capital', settings.capital)
    above('The number of entries', settings.entries)
    above('The size', Object.values(settings.size)[0] ?? 0)
    notBelow('The commission', Object.values(settings.commission)[0] ?? -1)
    notBelow('The slippage', settings.slippage)
    notBelow('The margin', settings.margin)
}

/** Runs a strategy over past bars, the oldest first. */
export function backtest(
    strategy: Strategy<Inputs>,
    bars: Iterable<Bar>,
    options: RunOptions,
): Result {
    const run = new Run(strategy, options)
    for (const bar of bars) {
        run.next(bar)
    }

    return run.result()
}

/** How long it works before it lets the page draw. */
const TURN_MS = 12

/** The same in small pieces, for a page that must not stand still meanwhile. */
export async function backtestInPieces(
    strategy: Strategy<Inputs>,
    bars: Bar[],
    options: RunOptions & {
        /** From 0 to 1. */
        onProgress?: (part: number) => void
        signal?: AbortSignal
    },
): Promise<Result> {
    const { onProgress, signal, ...rest } = options
    const run = new Run(strategy, rest)
    let turn = performance.now()
    for (const [index, bar] of bars.entries()) {
        run.next(bar)
        if (performance.now() - turn > TURN_MS) {
            onProgress?.((index + 1) / bars.length)
            await new Promise(resolve => setTimeout(resolve, 0))
            signal?.throwIfAborted()
            turn = performance.now()
        }
    }
    onProgress?.(1)

    return run.result()
}
