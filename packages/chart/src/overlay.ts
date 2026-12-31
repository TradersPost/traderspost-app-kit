// The positions, orders and fills of the account on the chart, and what is done with them there: drag, cancel, close and start an order.
import type { Vela } from '@luxalgo/vela'
import {
    type RendererLayerArgs,
    registerNativeIndicator,
    registerRendererLayer,
} from '@luxalgo/vela/plugin'
import {
    type AccountBook,
    type EditableField,
    type HeldPosition,
    type Instrument,
    isWorking,
    keyOfPosition,
    type Measured,
    type OrderChange,
    profitAt,
} from '@traderspost/accounts'
import type { Order } from '@traderspost/sdk'
import type { Draft, DraftPrice, Place } from './draft.ts'
import {
    addAt,
    drawAdd,
    drawCard,
    drawFills,
    drawLines,
    drawTested,
    type Handle,
    isOnPart,
    type PlacedCandles,
    placeCandles,
} from './drawing.ts'
import {
    alertLine,
    type Exit,
    entryLines,
    exitLines,
    type Fill,
    FONT,
    fillOf,
    keyOfExit,
    type Line,
    orderLines,
    positionLine,
    type TestedTrade,
    testedFills,
} from './lines.ts'
import { DEFAULT_LOOK, type Look } from './look.ts'
import type { Market } from './market.ts'
import type { Quote } from './quote.ts'
import { minMoveOf, pointValueOf } from './steps.ts'

/** What is on the chart now. */
interface Shown {
    lines: Line[]
    fills: Fill[]
    /** The trades of a test, or null while those of the account are shown. */
    tested: TestedTrade[] | null
    /** Whether an order can be started. */
    canAdd: boolean
    tapped: number | null
    look: Look
    /** Tells the overlay where things were drawn. */
    drawn: (now: Drawn) => void
}

type PointerPlace = Pick<PointerEvent, 'clientX' | 'clientY'>
type Priced = Pick<Instrument, 'symbol' | 'assetClass'>

/** What the prices of an order are stepped by: its own, when it has any. */
export type Stepped = Priced & Pick<Order, 'limitPrice' | 'stopPrice'>

const textOf = (value: number | null): string | null =>
    value === null ? null : String(value)

/**
 * What the app does with the trades on the chart. Each is optional, and what is left out is not offered: without any of them the chart only
 * shows the trades. The chart itself sends nothing to a broker.
 */
export interface TradeActions {
    /** Whether the broker takes a change of this field, which can then be dragged. */
    canEdit?: (order: Order, field: EditableField) => boolean
    /**
     * An order was dragged to another price: ask the person, then send the change. The line stays where it was dropped until `putBack()`.
     * Null when the label was only clicked.
     */
    onEdit?: (order: Order, change: OrderChange | null) => void
    /** The × of an order or a position was clicked: ask the person, then cancel or close it. */
    onExit?: (what: { order: Order } | { position: HeldPosition }) => void
    /** Whether something else can be done with a position, and what offers that. */
    hasMore?: (position: HeldPosition) => boolean
    onMore?: (position: HeldPosition, at: Place) => void
    /** The order that is being written, or null. Call `draw()` when it changes. */
    draft?: () => (Draft & { entry: number }) | null
    /** One of its prices was dragged, or taken away. */
    setDraft?: (name: DraftPrice, price: number | null) => void
    /** One of its prices was clicked, for the person to type. */
    askDraft?: (name: DraftPrice) => void
    /** Whether an order can be started, and what offers those for a price. */
    canAdd?: () => boolean
    /** The price alerts of the charted symbol. Call `draw()` when they change. */
    alerts?: () => { id: string; price: number }[]
    /** The × of an alert was clicked. */
    onAlertExit?: (id: string) => void
    onAdd?: (price: number, at: Place) => void
}

/** Where the labels that can be dragged are, as they were last drawn. */
interface Drawn {
    canvas: HTMLCanvasElement | null
    handles: Handle[]
    priceAt: (y: number) => number
    candles: () => PlacedCandles | null
}

const NOTHING: Drawn = {
    canvas: null,
    handles: [],
    priceAt: () => 0,
    candles: () => null,
}

/** Vela knows a layer by its name in all charts of the page, so each overlay has one of its own. */
let count = 0

/** Draws what an overlay shows. Vela makes this layer in every chart, and only the one with the overlay gets something to draw. */
function registerLayer(id: string): void {
    registerRendererLayer({
        id,
        placement: 'above-data',
        repaintOnCursor: true,
        create: () => {
            let canvas: HTMLCanvasElement | null = null

            return {
                mount: mounted => {
                    canvas = mounted
                },
                render: args => {
                    const ctx = canvas?.getContext('2d')
                    const shown = args.data as Shown | undefined
                    if (canvas !== null && ctx && shown) {
                        shown.drawn(render(canvas, ctx, shown, args))
                    }
                },
            }
        },
    })
}

/** Where the names of the indicators end, which are above the canvas. It grows with each of them. */
function belowLegend(canvas: HTMLCanvasElement): number {
    const legend = canvas.parentElement?.querySelector(
        '[data-vela-pane="price"]',
    )

    return legend == null
        ? 0
        : legend.getBoundingClientRect().bottom -
              canvas.getBoundingClientRect().top
}

function render(
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
    { lines, fills, tested, canAdd, tapped, look }: Shown,
    args: RendererLayerArgs,
): Drawn {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    const { coords, bounds, bars, cursor } = args
    if (bars.length === 0) {
        return { ...NOTHING, canvas }
    }
    ctx.setTransform(coords.dpr, 0, 0, coords.dpr, 0, 0)
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, bounds.top, coords.width, bounds.height)
    ctx.clip()
    ctx.font = FONT
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 1
    drawTested(ctx, look, tested ?? [], args)
    const marks = drawFills(ctx, look, fills, args)
    const add = addAt({ canAdd, tapped }, args)
    const drawn: Drawn = {
        canvas,
        candles: () => placeCandles(args, canvas.getBoundingClientRect()),
        handles: [
            ...drawLines(ctx, look, lines, args, belowLegend(canvas)),
            ...(add === null ? [] : [drawAdd(ctx, look, add, args)]),
        ],
        priceAt: y => coords.yToPrice(y, args.scale, bounds),
    }
    const pointed =
        cursor === null
            ? undefined
            : marks.find(
                  ({ x, y }) => Math.hypot(cursor.x - x, cursor.y - y) < 12,
              )
    if (pointed !== undefined) {
        drawCard(ctx, look, pointed, args)
    }
    ctx.restore()

    return drawn
}

let cursors: CSSStyleSheet | null = null

/** Vela sets a cursor of its own, which these are over. A sheet made by code needs no exception in a Content-Security-Policy. */
function addCursors(): void {
    if (cursors !== null) {
        return
    }
    cursors = new CSSStyleSheet()
    cursors.replaceSync(`
        [data-trade-pointer="exit"], [data-trade-pointer="exit"] * { cursor: pointer !important }
        [data-trade-pointer="order"], [data-trade-pointer="order"] * { cursor: ns-resize !important }
    `)
    document.adoptedStyleSheets.push(cursors)
}

/** Keeps what the account does in the charted symbol on the chart. */
export class TradeOverlay {
    book: AccountBook
    shown: Shown
    isOn = true
    /** The chart shows the past, where the trades of today do not belong. */
    isPast = false
    pushes = new Set<() => void>()
    /** The order price that is being moved, until the change is sent or given up. */
    moved: {
        order: Order
        field: 'stopPrice' | 'limitPrice'
        price: number
    } | null = null
    /** The price that was tapped on a touch screen, which has no pointer for the button to follow. */
    tapped: number | null = null
    #on: TradeActions = {}
    #market: Market
    #quote: Quote
    #look: Look
    #drawn = NOTHING
    #tested: TestedTrade[] | null = null
    #layer = `traderspost-trades-${++count}`

    constructor({
        book,
        market,
        quote,
        look = DEFAULT_LOOK,
    }: {
        book: AccountBook
        market: Market
        quote: Quote
        look?: Look | undefined
    }) {
        this.book = book
        this.#market = market
        this.#quote = quote
        this.#look = look
        this.shown = this.#showing([], [])
        const layer = this.#layer
        registerLayer(layer)
        const { pushes } = this
        const latest = () => this.shown
        registerNativeIndicator({
            type: layer,
            title: 'Your trades',
            paneHint: 'price',
            overlay: true,
            legend: false,
            catalog: false,
            inputsSchema: () => [],
            defaultInputs: () => ({}),
            create: () => {
                let push = () => {}

                return {
                    start: context => {
                        push = () => context.pushData(latest())
                        pushes.add(push)
                        push()
                    },
                    onBars: () => {},
                    onViewport: () => {},
                    setInputs: () => {},
                    suspend: () => {},
                    resume: () => push(),
                    stop: () => pushes.delete(push),
                }
            },
        })
        book.onChange(() => this.draw())
    }

    /** Says what the app does with the trades from now on. */
    connect(actions: TradeActions): void {
        this.#on = actions
        this.draw()
    }

    #showing(lines: Line[], fills: Fill[]): Shown {
        return {
            lines,
            fills,
            tested: this.#tested,
            canAdd:
                !this.isPast &&
                this.#tested === null &&
                (this.#on.canAdd?.() ?? false),
            tapped: this.tapped,
            look: this.#look,
            drawn: now => {
                this.#drawn = now
            },
        }
    }

    /** The step the prices of an order go in. */
    #stepOf(order: Stepped): number {
        return minMoveOf(this.#market, this.#quote, this.book, order)
    }

    /** Where the candles are, once the chart has some. */
    candles(): PlacedCandles | null {
        return this.#drawn.candles()
    }

    handleAt({ clientX, clientY }: PointerPlace): Handle | undefined {
        const { canvas, handles } = this.#drawn
        if (canvas === null) {
            return undefined
        }
        const { left, top } = canvas.getBoundingClientRect()

        return handles.find(handle =>
            isOnPart(handle, { x: clientX - left, y: clientY - top }),
        )
    }

    /** What an exit button is for as it is now, or undefined when that is over. */
    exitNow({
        order,
        position,
        draft,
        add,
        alert,
        more,
    }: Exit): Exit | undefined {
        if (alert !== undefined) {
            return { alert }
        }
        if (more !== undefined) {
            const now = this.exitNow({ position: more })?.position

            return now === undefined ? undefined : { more: now }
        }
        if (add !== undefined) {
            return { add }
        }
        if (draft !== undefined) {
            return { draft }
        }
        if (order !== undefined) {
            const now = this.book.orders.get(order.id ?? '')

            return now !== undefined && isWorking(now)
                ? { order: now }
                : undefined
        }
        if (position === undefined) {
            return undefined
        }
        const now = this.book.positions.get(keyOfPosition(position))

        return now === undefined ? undefined : { position: now }
    }

    /** The labels take the pointer before Vela does, which would scroll the chart. Gives how to stop that. */
    listen(stage: HTMLElement): () => void {
        addCursors()
        const gone = new AbortController()
        const { signal } = gone
        let from: {
            handle: Handle
            y: number
            isMoved: boolean
            before: number | null
        } | null = null
        let tap: PointerEvent | null = null
        stage.addEventListener(
            'pointermove',
            event => {
                if (from === null) {
                    const handle = this.handleAt(event)
                    stage.dataset.tradePointer =
                        handle === undefined
                            ? ''
                            : handle.exit
                              ? 'exit'
                              : 'order'
                }
            },
            { capture: true, signal },
        )
        for (const name of [
            'pointerdown',
            'mousedown',
            'touchstart',
        ] as const) {
            stage.addEventListener(
                name,
                (event: PointerEvent | MouseEvent | TouchEvent) => {
                    const place = 'touches' in event ? event.touches[0] : event
                    const handle =
                        place === undefined ? undefined : this.handleAt(place)
                    if (handle === undefined && from === null) {
                        if (event instanceof PointerEvent) {
                            // A second finger zooms.
                            tap =
                                event.pointerType === 'touch' && event.isPrimary
                                    ? event
                                    : null
                        }

                        return
                    }
                    event.stopPropagation()
                    event.preventDefault()
                    if (
                        handle !== undefined &&
                        event instanceof PointerEvent &&
                        event.button === 0
                    ) {
                        from = {
                            handle,
                            y: event.clientY,
                            isMoved: false,
                            before:
                                handle.draft === undefined
                                    ? null
                                    : (this.#on.draft?.()?.[handle.draft] ??
                                      null),
                        }
                    }
                },
                { capture: true, passive: false, signal },
            )
        }
        const move = (event: PointerEvent) => {
            if (from === null || from.handle.exit) {
                return
            }
            const moved = event.clientY - from.y
            // A hand that shakes is not a drag.
            from.isMoved ||= Math.abs(moved) > 4
            if (from.isMoved) {
                const { order, field, lineY = 0, draft } = from.handle
                if (draft !== undefined) {
                    this.#on.setDraft?.(
                        draft,
                        this.exitAt(
                            from.handle,
                            this.#drawn.priceAt(lineY + moved),
                        ),
                    )

                    return
                }
                if (order === undefined || field === undefined) {
                    return
                }
                const step = this.#stepOf(order)
                const price = this.#drawn.priceAt(lineY + moved)
                this.moved = {
                    order,
                    field,
                    price: Math.max(
                        step,
                        Number((Math.round(price / step) * step).toFixed(10)),
                    ),
                }
                this.draw()
            }
        }
        const end = (isDone: boolean, event: PointerEvent | null) => {
            if (from === null) {
                if (tap !== null && isDone && event !== null) {
                    this.tap(tap, event)
                }
                tap = null

                return
            }
            const { handle, isMoved, before } = from
            from = null
            if (handle.exit) {
                // Leaving the button before letting go takes the click back.
                const isSame =
                    event !== null &&
                    keyOfExit(this.handleAt(event)?.exit) ===
                        keyOfExit(handle.exit)
                const now =
                    isDone && isSame ? this.exitNow(handle.exit) : undefined
                const at = { x: event?.clientX ?? 0, y: event?.clientY ?? 0 }
                if (now?.add !== undefined) {
                    this.#on.onAdd?.(this.stepped(now.add), at)
                } else if (now?.alert !== undefined) {
                    this.#on.onAlertExit?.(now.alert)
                } else if (now?.more !== undefined) {
                    this.#on.onMore?.(now.more, at)
                } else if (now?.draft !== undefined) {
                    this.#on.setDraft?.(now.draft, null)
                } else if (now?.order !== undefined) {
                    this.#on.onExit?.({ order: now.order })
                } else if (now?.position !== undefined) {
                    this.#on.onExit?.({ position: now.position })
                }

                return
            }
            if (handle.draft !== undefined) {
                if (!isDone) {
                    this.#on.setDraft?.(handle.draft, before)
                } else if (!isMoved) {
                    this.#on.askDraft?.(handle.draft)
                }

                return
            }
            const order = this.book.orders.get(handle.order?.id ?? '')
            if (isDone && order !== undefined && isWorking(order)) {
                this.#on.onEdit?.(
                    order,
                    isMoved && this.moved !== null
                        ? { [this.moved.field]: String(this.moved.price) }
                        : null,
                )
            } else {
                this.putBack()
            }
        }
        window.addEventListener('pointermove', move, { signal })
        window.addEventListener('pointerup', event => end(true, event), {
            signal,
        })
        window.addEventListener('pointercancel', event => end(false, event), {
            signal,
        })
        window.addEventListener(
            'keydown',
            event => {
                if (event.key === 'Escape' && from !== null) {
                    // It gives up the drag, and not the order form too.
                    event.stopPropagation()
                    end(false, null)
                }
            },
            { capture: true, signal },
        )

        return () => gone.abort()
    }

    /** Puts the button at the price that was tapped, or takes it away again. */
    tap(from: PointerPlace, { clientX, clientY }: PointerPlace): void {
        const isStill =
            Math.hypot(clientX - from.clientX, clientY - from.clientY) < 8
        if (!isStill || this.#drawn.canvas === null) {
            return
        }
        const { left, top, right, bottom } =
            this.#drawn.canvas.getBoundingClientRect()
        const isIn =
            clientX > left &&
            clientX < right &&
            clientY > top &&
            clientY < bottom
        const price =
            isIn && !this.isPast ? this.#drawn.priceAt(clientY - top) : null
        this.tapped =
            this.tapped === null && price !== null ? this.stepped(price) : null
        this.draw()
    }

    untap(): void {
        this.tapped = null
        this.draw()
    }

    /** A price of the charted symbol in the steps its orders go in. */
    stepped(price: number): number {
        const { symbol, assetClass } = this.#market.ticker
        const step = this.#stepOf({
            symbol,
            assetClass,
            limitPrice: null,
            stopPrice: null,
        })

        return Number(
            (Math.max(1, Math.round(price / step)) * step).toFixed(10),
        )
    }

    /** The price a line of the new order is dragged to: an exit stays on its own side of the entry, and the entry between its exits. */
    exitAt(
        { isUp, entry = 0, step = 0.01, between }: Handle,
        price: number,
    ): number {
        if (between !== undefined) {
            const kept = Math.min(
                Math.max(price, between.low + step),
                between.high - step,
            )

            return Number(
                (Math.max(1, Math.round(kept / step)) * step).toFixed(10),
            )
        }
        const steps = Math.round(price / step)
        // A hair less than a step, so that an entry on a step counts as on it.
        const own = isUp
            ? Math.floor(entry / step + 1e-6) + 1
            : Math.ceil(entry / step - 1e-6) - 1
        const kept = isUp ? Math.max(steps, own) : Math.min(steps, own)

        return Number((Math.max(1, kept) * step).toFixed(10))
    }

    /** The line goes where the order is. */
    putBack(): void {
        this.moved = null
        this.draw()
    }

    addTo(chart: Vela): void {
        chart.addNativeIndicator(this.#layer)
    }

    /** Draws the trades in other colors from now on. */
    setLook(look: Look): void {
        this.#look = look
        this.draw()
    }

    /** Shows the trades of a test in place of those of the account, or with null those of the account again. */
    showTested(trades: TestedTrade[] | null): void {
        this.#tested = trades
        this.untap()
        this.draw()
    }

    showPast(isPast: boolean): void {
        if (isPast !== this.isPast) {
            this.isPast = isPast
            this.untap()
        }
    }

    toggle(isOn: boolean): void {
        this.isOn = isOn
        this.draw()
    }

    draw(): void {
        const { book } = this
        const { ticker } = this.#market
        const look = this.#look
        const tested = this.#tested
        if (tested !== null) {
            this.shown = this.#showing(
                [],
                tested.flatMap(trade => testedFills(trade, look)),
            )
            this.#push()
            return
        }
        const canExit =
            book.account?.canTrade === true && this.#on.onExit !== undefined
        const isCharted = ({ symbol, assetClass }: Priced) =>
            !this.isPast &&
            this.isOn &&
            symbol === ticker.symbol &&
            assetClass === ticker.assetClass
        const orders = [...book.orders.values()].filter(isCharted)
        const draft = this.isPast ? null : (this.#on.draft?.() ?? null)
        const worth = (position: Measured) => (price: number) =>
            profitAt(
                {
                    ...position,
                    pointValue:
                        position.pointValue ??
                        textOf(pointValueOf(this.#market, this.#quote)),
                },
                price,
            )
        const step =
            draft === null
                ? 0.01
                : this.#stepOf({
                      ...draft,
                      limitPrice: String(draft.entry),
                      stopPrice: null,
                  })
        this.shown = this.#showing(
            [
                ...[...book.positions.values()]
                    .filter(isCharted)
                    .filter(p => p.averageEntryPrice != null)
                    .map(p =>
                        positionLine(p, book.profitOf(p), {
                            hasMore: this.#on.hasMore?.(p) ?? false,
                            canTrade: canExit,
                            look,
                        }),
                    ),
                ...orders
                    .filter(isWorking)
                    .map(order =>
                        this.moved !== null && order.id === this.moved.order.id
                            ? {
                                  ...order,
                                  [this.moved.field]: String(this.moved.price),
                              }
                            : order,
                    )
                    .flatMap(order => {
                        const exited = book.exitedBy(order)

                        return orderLines(order, {
                            canTrade: canExit,
                            look,
                            canEdit: field =>
                                this.#on.canEdit?.(order, field) ?? false,
                            exited,
                            profitAt:
                                exited === null ? () => null : worth(exited),
                        })
                    }),
                ...(this.isOn && !this.isPast
                    ? (this.#on.alerts?.() ?? [])
                    : []
                ).map(alert =>
                    alertLine(alert, this.#on.onAlertExit !== undefined, look),
                ),
                ...(draft === null
                    ? []
                    : [
                          ...entryLines(draft, step, look),
                          ...(draft.hasExits
                              ? exitLines(draft, {
                                    look,
                                    step,
                                    profitAt: worth({
                                        ...draft,
                                        quantity: String(draft.quantity),
                                        side:
                                            draft.side === 'buy'
                                                ? 'long'
                                                : 'short',
                                        averageEntryPrice: String(draft.entry),
                                        valueCurrency: 'USD',
                                    }),
                                })
                              : []),
                      ]),
            ],
            orders
                .filter(
                    order =>
                        order.filledAt !== null &&
                        order.averageFillPrice !== null,
                )
                .map(order => fillOf(order, look)),
        )
        this.#push()
    }

    #push(): void {
        for (const push of this.pushes) {
            push()
        }
    }
}
