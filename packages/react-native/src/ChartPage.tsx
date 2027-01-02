'use dom'

// The charts run here, in a web view: they are drawn by Vela, which needs a page. They get their data from the app and tell it what was tapped.
import '@traderspost/react/theme.css'
import '@traderspost/react/styles.css'
import {
    type Account,
    AccountBook,
    type EditableField,
    type Instrument,
    isSameInstrument,
    type OrderChange,
    type PriceAlert,
    SymbolSearch,
    setStorage,
} from '@traderspost/accounts'
import {
    ChartGrid,
    type Chosen,
    type Draft,
    type DraftPrice,
    TradingChart,
} from '@traderspost/chart'
import {
    ChartGridView,
    ChartToolbar,
    GridSwitch,
} from '@traderspost/react/chart'
import type { DOMProps } from 'expo/dom'
import { useEffect, useRef, useState } from 'react'
import { clientOver, RemoteStream } from './remote'
import type { Answer, Call, Exit, Wish } from './wire'

/** What the app shows and the chart goes along with. */
export interface Shown {
    account: Account
    instrument: Instrument
    timeframe: string
    isExtended: boolean
    hasTrades: boolean
    /** The line above it with the kind of chart, the indicators and more. */
    hasTools: boolean
    isLight: boolean
    /** What of each open order can be changed. */
    editable: Record<string, EditableField[]>
    alerts: PriceAlert[]
    /** The order that is written beside the chart, or null. */
    draft: Draft | null
}

interface ChartPageProps extends Shown {
    dom?: DOMProps
    api: string
    /** What the app remembers, for the chart to find its indicators again. Null when the chart is on the page of the app. */
    kept: Record<string, unknown> | null
    /** The accounts whose broker streams each kind of data. */
    has: { charting: string[]; trading: string[]; quoting: string[] }
    canTrade: boolean
    onCall: (call: Call) => Promise<Answer>
    onAsk: (wish: Wish) => Promise<void>
    onLeave: (id: number) => Promise<void>
    onNews: () => Promise<string>
    onStart: () => Promise<void>
    onKeep: (key: string, value: unknown) => Promise<void>
    onExit: (exit: Exit) => Promise<void>
    /** An order was dragged to another price. It is done when the question about it is over. */
    onEdit: (order: string, change: OrderChange) => Promise<void>
    onOrder: (order: string) => Promise<void>
    onPosition: (position: Exit) => Promise<void>
    /** The + at a price. */
    onPrice: (price: number) => Promise<void>
    onAlertExit: (id: string) => Promise<void>
    /** A price of the order that is written was dragged, or taken away. */
    onDraft: (name: DraftPrice, price: number | null) => Promise<void>
    /** With several charts another one was tapped. */
    onChart: (
        chart: Pick<Chosen, 'ticker' | 'timeframe' | 'isExtended'>,
    ) => Promise<void>
    onPicture?: (name: string, base64: string) => Promise<void>
}

interface Charts {
    grid: ChartGrid
    find: SymbolSearch['find']
}

export default function ChartPage(props: ChartPageProps) {
    const { account, instrument, timeframe, isExtended } = props
    const { isLight, hasTrades, alerts, draft, editable, canTrade } = props
    const [charts, setCharts] = useState<Charts | null>(null)
    /** The functions of the app are others each time it draws. */
    const app = useRef(props)
    app.current = props

    useEffect(() => {
        const { api, has, kept } = app.current
        if (kept !== null) {
            const all = { ...kept }
            setStorage({
                read: key => all[key] ?? null,
                write: (key, value) => {
                    all[key] = value
                    app.current.onKeep(key, value)
                },
                onChange: () => () => {},
            })
        }
        const line = {
            api,
            call: (call: Call) => app.current.onCall(call),
            ask: (wish: Wish) => app.current.onAsk(wish),
            leave: (id: number) => app.current.onLeave(id),
            news: () => app.current.onNews(),
        }
        // A web view can start over by itself, and what it asked for before is then nobody's.
        app.current.onStart()
        const client = clientOver(line)
        const stream = new RemoteStream(line, has)
        const book = new AccountBook(client, stream)
        const make = (chosen: Chosen & { key?: string }) => {
            const chart = new TradingChart({ client, stream, book, ...chosen })
            connect(chart, () => app.current)

            return chart
        }
        const shown = app.current
        const grid = new ChartGrid({
            first: make({
                account: shown.account,
                ticker: shown.instrument,
                timeframe: shown.timeframe,
                isExtended: shown.isExtended,
            }),
            make,
        })
        let { active } = grid
        const stop = grid.onChange(() => {
            if (grid.active !== active) {
                active = grid.active
                const { ticker, timeframe, isExtended } = active.market
                app.current.onChart({ ticker, timeframe, isExtended })
            }
        })
        const search = new SymbolSearch(client)
        setCharts({ grid, find: (text, one) => search.find(text, one) })

        return () => {
            stop()
            book.close()
            stream.end()
        }
    }, [])

    const grid = charts?.grid
    useEffect(() => {
        const market = grid?.active.market
        if (
            market !== undefined &&
            (market.account.key !== account.key ||
                !isSameInstrument(market.ticker, instrument) ||
                market.timeframe !== timeframe ||
                market.isExtended !== isExtended)
        ) {
            grid?.choose({ account, ticker: instrument, timeframe, isExtended })
        }
    }, [grid, account, instrument, timeframe, isExtended])

    useEffect(() => {
        document.documentElement.dataset.theme = isLight ? 'light' : 'dark'
        for (const chart of grid?.all ?? []) {
            chart.setLight(isLight)
        }
    }, [grid, isLight])

    // biome-ignore lint/correctness/useExhaustiveDependencies: the lines are drawn from these
    useEffect(() => {
        for (const { overlay } of grid?.all ?? []) {
            overlay.toggle(hasTrades)
            overlay.draw()
        }
    }, [grid, hasTrades, alerts, draft, editable])

    return (
        <main data-trades={canTrade}>
            <style>{props.kept === null ? ON_PAGE : ALONE}</style>
            {charts !== null && (
                <ChartGridView
                    grid={charts.grid}
                    toolbar={active =>
                        props.hasTools && (
                            <ChartToolbar
                                chart={active}
                                find={charts.find}
                                onPicture={
                                    props.onPicture &&
                                    (picture =>
                                        props.onPicture?.(
                                            `${active.market.ticker.symbol} ${timeframe}`,
                                            picture
                                                .toDataURL('image/png')
                                                .replace(/^.*,/, ''),
                                        ))
                                }
                            >
                                <GridSwitch grid={charts.grid} />
                            </ChartToolbar>
                        )
                    }
                />
            )}
        </main>
    )
}

/** What is done with the trades on a chart: the app does it, with its own questions. */
function connect(chart: TradingChart, app: () => ChartPageProps): void {
    const { overlay, market, quote } = chart
    const isActive = () =>
        isSameInstrument(app().instrument, market.ticker) &&
        app().timeframe === market.timeframe
    const isCharted = (one: Pick<Instrument, 'symbol' | 'assetClass'>) =>
        isSameInstrument(one, market.ticker)
    overlay.connect({
        alerts: () => app().alerts.filter(isCharted),
        onAlertExit: id => app().onAlertExit(id),
        canAdd: () => quote.price !== null,
        onAdd: price => {
            overlay.untap()
            app().onPrice(price)
        },
        draft: () => {
            const { draft } = app()
            const entry = draft?.entry ?? quote.price

            return draft === null || entry === null || !isActive()
                ? null
                : { ...draft, entry }
        },
        setDraft: (name, price) => app().onDraft(name, price),
        ...(app().canTrade && {
            canEdit: ({ id }, field) =>
                app().editable[id ?? '']?.includes(field) === true,
            onEdit: ({ id }, change) => {
                if (id === null) {
                    overlay.putBack()
                } else if (change === null) {
                    app().onOrder(id)
                } else {
                    app()
                        .onEdit(id, change)
                        .finally(() => overlay.putBack())
                }
            },
            onExit: what => {
                if ('position' in what) {
                    const { symbol, assetClass, side } = what.position
                    app().onExit({ symbol, assetClass, side })
                } else if (what.order.id !== null) {
                    app().onExit({ order: what.order.id })
                }
            },
            hasMore: () => true,
            onMore: ({ symbol, assetClass, side }) =>
                app().onPosition({ symbol, assetClass, side }),
        }),
    })
}

/** In a web view the page is the chart. In a browser it has the place the app gives it. */
const ALONE = `
html, body, #root { height: 100%; margin: 0; overflow: hidden; background: var(--background); }
main { width: 100vw; height: 100vh; -webkit-user-select: none; user-select: none; }
`
const ON_PAGE = 'main { width: 100%; height: 100%; }'
