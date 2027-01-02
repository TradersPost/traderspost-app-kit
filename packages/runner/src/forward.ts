import {
    type Account,
    barsOf,
    type ChartBar,
    type Feed,
    History,
    type Instrument,
    type Link,
    type LiveSource,
    Store,
    type Timeframe,
} from '@traderspost/accounts'
import {
    type Bar,
    type Fill,
    type InputValue,
    type Position,
    type Result,
    Run,
    type Settings,
    type Side,
    type Strategy,
    valuesOf,
} from '@traderspost/engine'
import type { BarSessionChoice, TradersPostClient } from '@traderspost/sdk'
import { AssetReader } from './asset.ts'
import { settingsOf } from './backtest.ts'
import { feedFor, LENGTHS } from './bars.ts'
import { type Entry, type Journal, MemoryJournal } from './journal.ts'
import { Ready } from './ready.ts'
import { NoBarsError, WARM_UP } from './shelf.ts'
import {
    askedFor,
    checkTarget,
    type SentSignal,
    send,
    toldBy,
} from './signals.ts'
import { shortened, wayTo } from './way.ts'

/** What fills this long after it should have is late: the price is another one by now. */
const LATE_MS = 30_000
const READ_AGAIN_MS = 15_000
const SEND_AGAIN_MS = 3_000

/** The journal is of another strategy, symbol or setting. */
export class OtherRunError extends Error {}

export interface ForwardPlan {
    strategy: Strategy
    ticker: Instrument
    /** For the bars that only a broker has, as those of futures. */
    account: Account | null
    timeframe: Timeframe
    session: BarSessionChoice
    inputs: Record<string, InputValue>
    settings: Partial<Settings>
    /** The id of the strategy at TradersPost that gets a signal for each fill. Null only simulates. */
    sendTo: string | null
    /** Without it a strategy with a live subscription is refused. */
    allowLive?: boolean
}

/**
 * Runs a strategy on the bars as they come. Its orders are filled by the simulation at the live price, and each fill is a signal to a strategy
 * at TradersPost, which trades it with its own settings. With a journal it goes on where it was after the program was stopped.
 */
export class Forward extends Store {
    readonly plan: ForwardPlan
    state: 'starting' | 'running' | 'stopped' | 'failed' = 'starting'
    /** How the live bars stand. While they are lost, nothing fills and nothing is sent. */
    link: Link = 'connecting'
    error: unknown = null
    /** The newest last. */
    readonly signals: SentSignal[] = []
    /** How many subscriptions trade a signal by themselves, or null when none is sent. */
    subscriptions: number | null = null
    #client: TradersPostClient
    #live: LiveSource
    #journal: Journal
    #run: Run | null = null
    /** Null when nothing is sent. */
    #ready: Ready | null
    /** The name of the run in its journal. */
    #name = ''
    #history: History | null = null
    /** The size of the simulation, below zero when short. */
    #size = 0
    /** The side TradersPost was told of. */
    #told: Side | null = null
    /** The number of the last signal, also when it is not in `signals` yet. */
    #number = 0
    #lastClosed = 0
    #forming: Bar | null = null
    /** The way of the price that is not in the journal yet. */
    #way: number[] = []
    /** Since when nothing was heard, or null while all is heard. */
    #deafSince: number | null = 0
    #isCatchingUp = false
    /** What the stream says while the bars before it are read. */
    #heard: { bar: Bar; isClosed: boolean }[] = []
    #turn: Promise<void> = Promise.resolve()
    #sending: Promise<void> = Promise.resolve()
    #answersKept: Promise<void> = Promise.resolve()
    /** How many signals are about to leave. */
    #leaving = 0
    /** Whether something changed meanwhile. */
    #isUntold = false
    #leave: () => void = () => {}
    #isStopping = false
    /** Ends the wait before something is sent again. */
    #wake: () => void = () => {}
    #again: ReturnType<typeof setTimeout> | undefined

    constructor(
        client: TradersPostClient,
        live: LiveSource,
        plan: ForwardPlan,
        { journal = new MemoryJournal() }: { journal?: Journal } = {},
    ) {
        super()
        this.#client = client
        this.#live = live
        this.plan = plan
        this.#journal = journal
        this.#ready =
            plan.sendTo === null
                ? null
                : new Ready(client, LENGTHS[plan.timeframe], () => this.isIn)
        this.#inTurn(() => this.#start())
    }

    /** All up to now, or null before it started. What is still open counts at the last price. */
    get result(): Result | null {
        return this.#run?.result() ?? null
    }

    get position(): Position | null {
        return this.#run?.position ?? null
    }

    get equity(): number | null {
        return this.#run?.equity ?? null
    }

    /** Whether TradersPost was told to open something, and not yet to close it. */
    get isIn(): boolean {
        return this.#told !== null
    }

    /**
     * Ends it. What is open at a broker stays open, and nobody watches its stop anymore. With `isGettingOut` a last signal closes it.
     */
    async stop({
        isGettingOut = false,
    }: {
        isGettingOut?: boolean
    } = {}): Promise<void> {
        this.#leave()
        this.#ready?.stop()
        clearTimeout(this.#again)
        await this.#turn
        // One last try for what waits.
        this.#isStopping = true
        this.#wake()
        if (isGettingOut && this.#told !== null && this.#run !== null) {
            const signal = this.#signalOf(
                { action: 'exit' },
                { id: 'stop', price: this.#forming?.close ?? 0 },
            )
            await this.#keep({
                type: 'step',
                time: this.#forming?.time ?? this.#lastClosed,
                prices: [],
                bar: null,
                signals: [signal],
            })
        }
        await this.#sending
        await this.#answersKept
        await this.#journal.close?.().catch(error => this.#fail(error))
        if (this.state !== 'failed') {
            this.state = 'stopped'
        }
        this.changed()
    }

    /** One after the other, so that a price never overtakes the one before it. */
    #inTurn(work: () => Promise<void>): void {
        this.#turn = this.#turn.then(async () => {
            if (this.state === 'failed' || this.state === 'stopped') {
                return
            }
            try {
                await work()
            } catch (error) {
                this.#fail(error)
            }
        })
    }

    #fail(error: unknown): void {
        this.#leave()
        this.#ready?.stop()
        this.state = 'failed'
        this.error = error
        this.changed()
    }

    async #start(): Promise<void> {
        const { ticker, account, timeframe, session, sendTo, allowLive } =
            this.plan
        const feed = feedFor(ticker, account)
        if (
            feed.account !== undefined &&
            !this.#live.charting.has(feed.account)
        ) {
            throw new NoBarsError(
                `${feed.label} has no live bars. Choose an account whose broker has them.`,
            )
        }
        const [entries, instrument, subscriptions] = await Promise.all([
            this.#journal.read(),
            new AssetReader(this.#client).read(ticker),
            sendTo === null
                ? null
                : checkTarget(this.#client, sendTo, ticker, {
                      allowLive: allowLive === true,
                  }),
        ])
        this.subscriptions = subscriptions
        const history = this.#historyOf(feed)
        this.#history = history
        const [first = await this.#begin(history), ...rest] = entries
        if (first.type !== 'start' || first.plan !== this.#planText()) {
            throw new OtherRunError(
                'The journal is of another strategy, symbol or setting. Use a new one, or change them back.',
            )
        }
        this.#name = first.run
        const run = new Run(this.plan.strategy, {
            instrument,
            settings: settingsOf(this.plan),
            inputs: this.plan.inputs,
            from: first.from,
        })
        this.#run = run
        for (const bar of first.bars) {
            run.next(bar)
            this.#lastClosed = bar.time
        }
        for (const entry of rest) {
            this.#replay(entry, run)
        }
        // Nobody knows whether the one that was on its way arrived.
        for (const signal of this.signals) {
            if (signal.state === 'sending') {
                Object.assign(signal, {
                    state: 'unclear',
                    problem: 'The program stopped before an answer came.',
                })
            }
        }
        this.#leave = this.#live.bars(
            feed,
            { symbol: ticker.symbol, timeframe, session },
            ({ time, open, high, low, close, volume, closed }) =>
                this.#hear(
                    {
                        time: time.getTime(),
                        open: Number(open),
                        high: Number(high),
                        low: Number(low),
                        close: Number(close),
                        ...(volume !== null && { volume: Number(volume) }),
                    },
                    closed,
                ),
            link => this.#linked(link),
        )
        this.state = 'running'
        this.changed()
    }

    /** What makes one run another one. */
    #planText(): string {
        const { strategy, ticker, timeframe, session, inputs, sendTo } =
            this.plan

        return JSON.stringify([
            strategy.name,
            ticker.assetClass,
            ticker.symbol,
            timeframe,
            session,
            valuesOf(strategy.inputs, inputs),
            settingsOf(this.plan),
            sendTo,
        ])
    }

    #historyOf(feed: Feed): History {
        const { ticker, timeframe, session } = this.plan
        const { symbol, assetClass } = ticker

        return new History(asked =>
            barsOf(this.#client, feed, {
                symbol,
                assetClass,
                timeframe,
                session,
                ...asked,
            }),
        )
    }

    /** The first entry of a new journal. */
    async #begin(history: History): Promise<Entry & { type: 'start' }> {
        const bars = this.#closedOf(await history.read({ limit: WARM_UP }))
        const last = bars.at(-1)
        if (last === undefined) {
            throw new NoBarsError('There are no bars of this symbol.')
        }
        const entry = {
            type: 'start' as const,
            run: crypto.randomUUID(),
            plan: this.#planText(),
            from: last.time + 1,
            bars,
        }
        await this.#journal.add(entry)

        return entry
    }

    /** Without the one that is forming. */
    #closedOf(bars: ChartBar[]): ChartBar[] {
        const now = Date.now()

        return bars.filter(
            ({ time }, index) =>
                index < bars.length - 1 ||
                time + LENGTHS[this.plan.timeframe] <= now,
        )
    }

    #replay(entry: Entry, run: Run): void {
        if (entry.type === 'answer') {
            this.#answered(entry)
        } else if (entry.type === 'step') {
            for (const price of entry.prices) {
                this.#count(run.move(entry.time, price))
            }
            if (entry.bar !== null) {
                this.#count(run.next(entry.bar).fills)
                this.#lastClosed = entry.bar.time
            }
            // The rest of a bar that is still open comes from the stream, which tells all of it.
            if (entry.bar !== null) {
                this.#forming = null
            } else if (entry.prices.length > 0) {
                this.#forming = barOfWay(
                    entry.time,
                    entry.prices,
                    this.#forming,
                )
            }
            for (const signal of entry.signals) {
                this.signals.push({ ...signal })
                this.#number = signal.number
                this.#told =
                    signal.payload === null
                        ? this.#told
                        : toldBy(signal.payload, this.#told)
            }
        }
    }

    #count(fills: Fill[]): void {
        for (const { side, quantity } of fills) {
            this.#size = Number(
                (this.#size + (side === 'buy' ? quantity : -quantity)).toFixed(
                    8,
                ),
            )
        }
    }

    #linked(link: Link): void {
        this.link = link
        if (link === 'refused') {
            this.#fail(
                new NoBarsError('The live bars of this symbol were refused.'),
            )

            return
        }
        if (link === 'live') {
            if (this.#deafSince !== null && !this.#isCatchingUp) {
                this.#catchUpSoon()
            }
        } else {
            this.#deafSince ??= Date.now()
        }
        this.changed()
    }

    #catchUpSoon(): void {
        this.#isCatchingUp = true
        this.#inTurn(async () => {
            try {
                await this.#catchUp()
                this.error = null
            } catch (error) {
                // Without those bars it cannot go on, and they can be there the next time.
                this.error = error
                this.#again = setTimeout(
                    () => this.#catchUpSoon(),
                    READ_AGAIN_MS,
                )
                this.changed()
            }
        })
    }

    /** What happened while nothing was heard is only in the history. */
    async #catchUp(): Promise<void> {
        const history = this.#history
        const since = this.#deafSince ?? 0
        if (history === null) {
            return
        }
        // Where to go on from, for a journal that knows more than was read here.
        if (![...history.bars.keys()].some(time => time >= this.#lastClosed)) {
            history.keep({
                time: this.#lastClosed,
                open: 0,
                high: 0,
                low: 0,
                close: 0,
            })
        }
        const bars = await history.newest()
        const closed = this.#closedOf(bars)
        const isLate = (time: number) =>
            Date.now() - Math.max(since, time) > LATE_MS
        for (const bar of bars) {
            await this.#take(bar, closed.includes(bar), isLate(bar.time))
        }
        const heard = this.#heard
        this.#heard = []
        this.#isCatchingUp = false
        if (this.link === 'live') {
            this.#deafSince = null
        }
        for (const { bar, isClosed } of heard) {
            await this.#take(
                bar,
                isClosed,
                this.#forming?.time !== bar.time && isLate(bar.time),
            )
        }
        this.changed()
    }

    #hear(bar: Bar, isClosed: boolean): void {
        if (this.#deafSince !== null || this.#isCatchingUp) {
            this.#heard.push({ bar, isClosed })

            return
        }
        this.#ready?.heard(bar.time)
        this.#inTurn(() => this.#take(bar, isClosed, false))
    }

    /** A bar as it is now. */
    async #take(bar: Bar, isClosed: boolean, isLate: boolean): Promise<void> {
        const run = this.#run
        // One that is closed can be sent again, corrected. What was traded on it stays.
        if (run === null || bar.time <= this.#lastClosed) {
            return
        }
        this.#history?.keep(bar)
        const forming = this.#forming
        if (forming !== null && forming.time < bar.time) {
            // Nobody said that it closed, but the next one is here.
            await this.#close(run, forming, isLate)
        } else if (forming !== null && forming.time > bar.time) {
            return
        }
        if (isClosed && this.#forming === null) {
            await this.#close(run, bar, isLate)

            return
        }
        for (const price of wayTo(bar, this.#forming)) {
            const fills = run.move(bar.time, price)
            this.#way.push(price)
            if (fills.length > 0) {
                await this.#keep({
                    type: 'step',
                    time: bar.time,
                    prices: this.#wayDone(),
                    bar: null,
                    signals: this.#signalsFor(fills, isLate),
                })
            }
        }
        this.#forming = bar
        if (isClosed) {
            await this.#close(run, bar, isLate)
        }
        this.changed()
    }

    async #close(run: Run, bar: Bar, isLate: boolean): Promise<void> {
        const prices = this.#wayDone()
        const { fills } = run.next(bar)
        this.#lastClosed = bar.time
        this.#forming = null
        await this.#keep({
            type: 'step',
            time: bar.time,
            prices,
            bar,
            signals: this.#signalsFor(fills, isLate),
        })
        this.changed()
    }

    #wayDone(): number[] {
        const way = this.#way
        this.#way = []

        return way.length === 0 ? [] : shortened(way)
    }

    #signalsFor(fills: Fill[], isLate: boolean): SentSignal[] {
        const { sendTo, ticker } = this.plan

        return fills.flatMap(fill => {
            const before = this.#size
            this.#count([fill])
            if (sendTo === null) {
                return []
            }
            const asked = askedFor({
                before,
                after: this.#size,
                told: this.#told,
                isLate,
                assetClass: ticker.assetClass,
            })

            return [this.#signalOf(asked, fill)]
        })
    }

    #signalOf(
        asked: ReturnType<typeof askedFor>,
        { id, price }: Pick<Fill, 'id' | 'price'>,
    ): SentSignal {
        const at = Date.now()
        this.#number += 1
        if (asked !== null) {
            this.#told = toldBy(asked, this.#told)
        }

        return {
            number: this.#number,
            at,
            order: id,
            price,
            payload:
                asked === null
                    ? null
                    : {
                          ticker: this.plan.ticker.symbol,
                          ...asked,
                          price: String(price),
                          time: new Date(at).toISOString(),
                          extras: {
                              strategy: this.plan.strategy.name,
                              order: id,
                          },
                      },
            state: asked === null ? 'missed' : 'sending',
            signalId: null,
            problem: null,
        }
    }

    /** First it is remembered, and only then sent. The other way round, a program that stops in between would send it again. */
    async #keep(entry: Entry & { type: 'step' }): Promise<void> {
        if (entry.signals.length === 0 && this.#journal.addSoon) {
            // A price that comes right after it can have a signal, which must not wait for this.
            this.#journal.addSoon(entry).catch(error => this.#fail(error))
        } else {
            await this.#journal.add(entry)
        }
        this.signals.push(...entry.signals)
        for (const signal of entry.signals) {
            this.#send(signal)
            this.#ready?.sent()
        }
        this.changed()
    }

    /** What somebody does with a change can take long. A signal that is about to leave goes first. */
    override changed(): void {
        if (this.#leaving === 0) {
            super.changed()
        } else {
            this.#isUntold = true
        }
    }

    /** Holds back what changed until the signal had the time to leave. */
    #letLeave(): void {
        this.#leaving += 1
        setTimeout(() => {
            this.#leaving -= 1
            if (this.#leaving === 0 && this.#isUntold) {
                this.#isUntold = false
                super.changed()
            }
        })
    }

    #send(signal: SentSignal): void {
        const { payload, number } = signal
        const { sendTo } = this.plan
        if (payload === null || sendTo === null) {
            return
        }
        this.#letLeave()
        this.#sending = this.#sending.then(async () => {
            const { answer } = await this.#sendUntilTaken(
                () =>
                    send(
                        this.#client,
                        sendTo,
                        payload,
                        `${this.#name}-${number}`,
                    ),
                payload.action === 'exit' ? Infinity : signal.at + LATE_MS,
            )
            this.#answered({ number, ...answer })
            this.changed()
            // The next signal does not wait for this.
            const kept = this.#journal
                .add({ type: 'answer', number, ...answer })
                .catch(error => this.#fail(error))
            this.#answersKept = this.#answersKept.then(() => kept)
        })
    }

    /** One that certainly did not arrive is sent again: an entry for as long as it is not late, and an exit until it gets there. */
    async #sendUntilTaken(
        once: () => ReturnType<typeof send>,
        until: number,
    ): ReturnType<typeof send> {
        for (;;) {
            const sent = await once()
            if (
                !sent.canRepeat ||
                this.#isStopping ||
                Date.now() + SEND_AGAIN_MS > until
            ) {
                return sent
            }
            await new Promise<void>(resolve => {
                this.#wake = resolve
                setTimeout(resolve, SEND_AGAIN_MS)
            })
        }
    }

    #answered({
        number,
        state,
        signalId,
        problem,
    }: Pick<SentSignal, 'number' | 'state' | 'signalId' | 'problem'>): void {
        const signal = this.signals.find(one => one.number === number)
        if (signal === undefined) {
            return
        }
        Object.assign(signal, { state, signalId, problem })
        // What was refused did not happen, unless something else was asked for since.
        if (state === 'refused' && number === this.#number) {
            this.#told = this.signals.reduce<Side | null>(
                (told, one) =>
                    one.payload === null || one.state === 'refused'
                        ? told
                        : toldBy(one.payload, told),
                null,
            )
        }
    }
}

/** What the bar looked like where its way ends. */
const barOfWay = (time: number, prices: number[], before: Bar | null): Bar => {
    const [open = 0] = prices
    const seen = before?.time === time ? before : null

    return {
        time,
        open: seen?.open ?? open,
        high: Math.max(seen?.high ?? open, ...prices),
        low: Math.min(seen?.low ?? open, ...prices),
        close: prices.at(-1) ?? open,
    }
}
