import { CurveMaker, withCurve } from './curve.ts'
import { type Others, Simulator } from './simulator.ts'
import {
    type Desk,
    type Inputs,
    type InputValue,
    type Strategy,
    valuesOf,
} from './strategy.ts'
import { summaryOf } from './summary.ts'
import { minuteOf } from './time.ts'
import type {
    Bar,
    Fill,
    Instrument,
    Orders,
    Position,
    Result,
    Rules,
    Settings,
    Trade,
} from './types.ts'

export const SETTINGS: Settings = {
    capital: 100_000,
    size: { percentOfEquity: 100 },
    commission: { percent: 0 },
    slippage: 0,
    beyond: 0,
    holding: { short: 0, margin: 0 },
    rules: {},
    timezone: 'UTC',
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
    /** The smaller bars inside of one, the oldest first. With them the way through a bar is known better. `insideOf` finds them. */
    inside?: (bar: Bar) => readonly Bar[]
    /** Closes at the last price what is open when the bars end. */
    isClosedAtEnd?: boolean
    /** What the other symbols of the same account have now. `backtestTogether` gives it. */
    others?: () => Others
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
    return {
        enter: (side, order) => {
            if (isTrading()) {
                orders.enter(side, order)
            }
        },
        exit: order => {
            if (isTrading()) {
                orders.exit(order)
            }
        },
        close: order => {
            if (isTrading()) {
                orders.close(order)
            }
        },
        send: order => {
            if (isTrading()) {
                orders.send(order)
            }
        },
        cancel: id => {
            if (isTrading()) {
                orders.cancel(id)
            }
        },
        cancelAll: () => {
            if (isTrading()) {
                orders.cancelAll()
            }
        },
    }
}

const NOTHING_INSIDE: readonly Bar[] = []

/** Goes on with a closed bar without saying what it changed, for the many bars of the past. Only for this package. */
export let advance: (run: Run, bar: Bar) => void
/** Tells a run that has not begun where all of its bars will come from, so that it does not have to keep them a second time. Only for this package. */
export let readFrom: (run: Run, bars: readonly Bar[]) => void
/** Whether anything is open. Only for this package. */
export let hasOpen: (run: Run) => boolean

/** A strategy on its way through bars, whether they are past ones or come one by one. The same bars always give the same result. */
export class Run {
    static {
        advance = (run, bar) => {
            run.#advance(bar)
        }
        readFrom = (run, bars) => {
            run.#bars = bars
            run.#curve = new CurveMaker(bars.length)
        }
        hasOpen = run => run.#simulator.isOpen
    }

    readonly instrument: Instrument
    readonly settings: Settings
    readonly inputs: Record<string, InputValue>
    #name: string
    #simulator: Simulator
    #onBar: (bar: Bar) => void
    #from: number
    /** Those up to now, and with `readFrom` also later ones, which nobody gets to see. */
    #bars: readonly Bar[] = []
    /** The same, when it keeps them itself. */
    #own: Bar[] = []
    /** How many there were. */
    #count = 0
    /** Where the first bar with orders is, or -1. */
    #first = -1
    #curve = new CurveMaker()
    #barsOpen = 0
    #plots: Result['plots'] = {}
    #isBroke = false
    #inside: (bar: Bar) => readonly Bar[]
    /** In how many bars the way was known. */
    #known = 0
    /** The bar that `move` is in, or null when the last one is closed. */
    #forming: number | null = null

    constructor(
        strategy: Strategy<Inputs>,
        {
            instrument,
            settings,
            inputs,
            from = -Infinity,
            inside = () => NOTHING_INSIDE,
            others,
        }: RunOptions,
    ) {
        this.instrument = { ...INSTRUMENT, ...instrument }
        this.settings = { ...SETTINGS, ...strategy.settings, ...settings }
        check(this.instrument, this.settings)
        this.inputs = valuesOf(strategy.inputs, inputs)
        this.#name = strategy.name
        this.#from = from
        this.#inside = inside
        const simulator = new Simulator(this.instrument, this.settings, others)
        this.#simulator = simulator
        const plots = this.#plots
        const index = () => this.#count - 1
        const past = (count: number) =>
            count < 0 ? undefined : this.#bars[index() - count]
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
                return now('index', index())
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
            past,
            plot: (name, value) => {
                plots[name] ??= []
                plots[name].push({ time: past(0)?.time ?? 0, value })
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

    /** What this symbol adds to the account. */
    get share(): Others {
        return this.#simulator.share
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
        const last = this.#bars[this.#count - 1]
        if (last !== undefined && time <= last.time) {
            throw new Error(
                'The bars have to come in the order of their time, each once.',
            )
        }
    }

    /** Goes on with the next closed bar. Of the one that `move` was in, only the way to its close is left. */
    next(bar: Bar): Step {
        const simulator = this.#simulator
        const fills = simulator.fills.length
        const trades = simulator.trades.length
        const equity = this.#advance(bar)

        return {
            bar,
            fills: simulator.fills.slice(fills),
            trades: simulator.trades.slice(trades),
            equity,
        }
    }

    #keep(bar: Bar): void {
        if (this.#count === 0) {
            this.#own = []
            this.#bars = this.#own
        }
        this.#own.push(bar)
    }

    /** Gives what the account is worth then. */
    #advance(bar: Bar): number {
        const { time, open, high, low, close } = bar
        this.#mustFollow(time)
        const forming = this.#forming
        if (forming !== null && forming !== time) {
            throw new Error('The bar before has to be closed first.')
        }
        if (
            !(
                Number.isFinite(time) &&
                Number.isFinite(open) &&
                Number.isFinite(high) &&
                Number.isFinite(low) &&
                Number.isFinite(close)
            )
        ) {
            throw new Error('A bar needs a time and four prices.')
        }
        const simulator = this.#simulator
        if (this.#bars[this.#count] !== bar) {
            this.#keep(bar)
        }
        this.#count += 1
        if (this.#first === -1 && time >= this.#from) {
            this.#first = this.#count - 1
        }
        if (forming === null) {
            const inside = this.#inside(bar)
            simulator.walk(bar, inside)
            this.#known += this.#first !== -1 && inside.length > 1 ? 1 : 0
        } else {
            simulator.go(close)
            this.#forming = null
            this.#known += this.#first === -1 ? 0 : 1
        }
        this.#onBar(bar)
        if (this.settings.fillAt === 'close') {
            simulator.settle()
        }
        const { equity } = simulator
        if (this.#first !== -1) {
            this.#curve.add(time, equity, close)
            this.#barsOpen += simulator.isOpen ? 1 : 0
        }
        if (equity <= 0 && !this.#isBroke) {
            simulator.cancelAll()
            simulator.close({ id: 'broke' })
            simulator.settle()
            this.#isBroke = true
        }

        return equity
    }

    /** Closes what is open at the last price, when nothing comes anymore. */
    finish(): void {
        const simulator = this.#simulator
        simulator.cancelAll()
        simulator.close({ id: 'end', now: true })
        this.#curve.correct(simulator.equity)
    }

    /** All of it up to the last bar. */
    result(): Result {
        const simulator = this.#simulator
        const isTrading = this.#first !== -1
        const first = isTrading ? this.#bars[this.#first] : undefined
        const bars = isTrading ? this.#count - this.#first : 0
        const open = simulator.open
        const curve = this.#curve.take()
        const result: Result = {
            strategy: this.#name,
            instrument: this.instrument,
            settings: this.settings,
            inputs: this.inputs,
            from: first?.time ?? 0,
            to: isTrading ? (this.#bars[this.#count - 1]?.time ?? 0) : 0,
            bars,
            trades: [...simulator.trades],
            open,
            fills: [...simulator.fills],
            refusals: [...simulator.refusals],
            equity: [],
            plots: this.#plots,
            mostInvested: simulator.mostInvested,
            detail: bars === 0 ? 0 : this.#known / bars,
            isBroke: this.#isBroke,
            summary: summaryOf({
                capital: this.settings.capital,
                trades: simulator.trades,
                open,
                curve,
                firstPrice: first?.open ?? 0,
                barsOpen: this.#barsOpen,
                maxDrawdown: simulator.maxDrawdown,
                maxDrawdownPercent: simulator.maxDrawdownPercent,
            }),
        }

        return withCurve(result, curve)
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
    for (const cost of Object.values(settings.commission)) {
        notBelow('The commission', cost)
    }
    notBelow('What the price has to go past a limit', settings.beyond)
    notBelow('The cost of selling short', settings.holding.short)
    notBelow('The cost of borrowed money', settings.holding.margin)
    checkRules(above, settings.rules)
    notBelow('The slippage', settings.slippage)
    notBelow('The margin', settings.margin)
}

function checkRules(
    above: (name: string, value: number) => void,
    { quantity, drawdown, dayLoss, ordersADay, losingDays, hours }: Rules,
): void {
    for (const limit of [
        quantity,
        ordersADay,
        losingDays,
        ...Object.values(drawdown ?? {}),
        ...Object.values(dayLoss ?? {}),
    ]) {
        if (limit !== undefined) {
            above('The limit of a rule', limit)
        }
    }
    if (hours !== undefined && !(minuteOf(hours.from) < minuteOf(hours.to))) {
        throw new Error('The hours have to be two times, as 09:30 and 15:55.')
    }
}

/** Runs a strategy over past bars, the oldest first. */
export function backtest(
    strategy: Strategy<Inputs>,
    bars: Iterable<Bar>,
    options: RunOptions,
): Result {
    const run = new Run(strategy, options)
    if (Array.isArray(bars)) {
        readFrom(run, bars)
    }
    for (const bar of bars) {
        advance(run, bar)
    }
    if (options.isClosedAtEnd === true) {
        run.finish()
    }

    return run.result()
}

/** How long it works before it lets the page draw. */
const TURN_MS = 12

/** Gives the page a turn. A timer would wait for four milliseconds in a browser, each time. */
const pause = (): Promise<void> => {
    const { scheduler } = globalThis as {
        scheduler?: { yield?: () => Promise<void> }
    }

    return scheduler?.yield === undefined
        ? new Promise(resolve => setTimeout(resolve, 0))
        : scheduler.yield()
}

/** How long it works at most before it looks at the time again, and how many steps that are at most. */
const LOOK_MS = 1
const MOST_STEPS = 1_024

/** Lets the page draw now and then. */
export class Turns {
    #since = performance.now()
    #looked = this.#since
    /** Looking at the time takes as long as a step, so it is not done at each one. */
    #every = 1
    #steps = 0

    /** Whether it worked for long enough. Ask it after each step. */
    get isOver(): boolean {
        this.#steps += 1
        if (this.#steps < this.#every) {
            return false
        }
        this.#steps = 0
        const now = performance.now()
        this.#every =
            now - this.#looked < LOOK_MS
                ? Math.min(MOST_STEPS, 2 * this.#every)
                : Math.max(1, Math.floor(this.#every / 4))
        this.#looked = now

        return now - this.#since > TURN_MS
    }

    async next(signal?: AbortSignal): Promise<void> {
        await pause()
        signal?.throwIfAborted()
        this.#since = performance.now()
        this.#looked = this.#since
    }
}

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
    readFrom(run, bars)
    const turns = new Turns()
    let count = 0
    for (const bar of bars) {
        advance(run, bar)
        count += 1
        if (turns.isOver) {
            onProgress?.(count / bars.length)
            await turns.next(signal)
        }
    }
    if (rest.isClosedAtEnd === true) {
        run.finish()
    }
    onProgress?.(1)

    return run.result()
}
