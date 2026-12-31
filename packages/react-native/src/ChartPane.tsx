import {
    type Account,
    type AccountBook,
    type Capabilities,
    type HeldPosition,
    type Instrument,
    isSameInstrument,
    type LiveStream,
    type PriceAlerts,
    patientFetch,
    writeStored,
} from '@traderspost/accounts'
import type { Ticket, Trader } from '@traderspost/orders'
import type { Order } from '@traderspost/sdk'
import { useEffect, useMemo, useRef } from 'react'
import ChartPage from './ChartPage'
import { ChartHost } from './host'
import { sharePicture } from './picture'
import { allKept } from './storage'
import { C, theme } from './theme'
import { useSaid } from './use-said'
import type { Exit } from './wire'

export interface ChartPaneProps {
    /** The address of the API, and what gives the token for it. The web view gets neither the token nor a way to send orders. */
    api: string
    token: () => Promise<string>
    stream: LiveStream
    accounts: Account[]
    book: AccountBook | null
    account: Account
    instrument: Instrument
    /** One of `TIMEFRAMES` of `@traderspost/chart`. */
    timeframe: string
    /** Whether stocks have their bars before and after the market too. */
    isExtended?: boolean
    /** Whether positions, orders and fills are on it. */
    hasTrades?: boolean
    /** The line above it with the kind of chart, the indicators and more. */
    hasTools?: boolean
    alerts: PriceAlerts
    capabilities: Capabilities
    /** Without one nothing can be changed on the chart. */
    trader: Trader | null
    /** The order that is written beside it: its prices are lines that can be moved. */
    ticket?: Ticket | null
    /** Something else was chosen on the chart itself, as with several of them. */
    onChart: (chart: {
        instrument: Instrument
        timeframe: string
        isExtended: boolean
    }) => void
    /** The + at a price. */
    onPrice: (price: number) => void
    onOrder: (order: Order) => void
    onPosition: (position: HeldPosition) => void
}

/** The chart, with the trades of an account on it. The web view it is in never has the sign-in, and it shares the live connection of the app. */
export function ChartPane({
    api,
    token,
    stream,
    accounts,
    book,
    account,
    instrument,
    timeframe,
    isExtended = false,
    hasTrades = true,
    hasTools = false,
    alerts,
    capabilities,
    trader,
    ticket = null,
    onChart,
    onPrice,
    onOrder,
    onPosition,
}: ChartPaneProps) {
    const tokenNow = useRef(token)
    tokenNow.current = token
    const host = useMemo(
        () =>
            new ChartHost({
                stream,
                api,
                token: () => tokenNow.current(),
                fetch: patientFetch,
            }),
        [stream, api],
    )
    useEffect(() => () => host.end(), [host])
    const has = useMemo(
        () => ({
            charting: [...stream.charting],
            trading: [...stream.trading],
            quoting: accounts.flatMap(({ id }) =>
                stream.quotesOf(id) === undefined || id === undefined
                    ? []
                    : [id],
            ),
        }),
        [stream, accounts],
    )
    // Later it only writes, as nothing else changes what the chart remembers.
    const kept = useMemo(allKept, [])
    const editable = useSaid(book, () =>
        Object.fromEntries(
            (book?.working ?? []).map(order => [
                order.id ?? '',
                capabilities.editable(account, order),
            ]),
        ),
    )
    const waiting = useSaid(alerts, () => alerts.all)
    const draft = useSaid(ticket, () =>
        ticket !== null && isSameInstrument(ticket.instrument, instrument)
            ? ticket.draft
            : null,
    )
    const canTrade = trader !== null && account.canTrade && account.enabled
    const positionOf = (exit: Exit) =>
        'order' in exit
            ? undefined
            : [...(book?.positions.values() ?? [])].find(
                  one => one.side === exit.side && isSameInstrument(one, exit),
              )

    return (
        <ChartPage
            // What may be done on the chart differs between accounts.
            key={String(canTrade)}
            dom={{
                scrollEnabled: false,
                bounces: false,
                style: { flex: 1, backgroundColor: C.page },
                containerStyle: { flex: 1 },
            }}
            api={api}
            kept={kept}
            account={account}
            instrument={instrument}
            timeframe={timeframe}
            isExtended={isExtended}
            hasTrades={hasTrades}
            hasTools={hasTools}
            isLight={theme.isLight}
            editable={editable}
            alerts={waiting}
            draft={draft}
            has={has}
            canTrade={canTrade}
            onStart={async () => host.end()}
            onCall={call => host.call(call)}
            onAsk={async wish => host.ask(wish)}
            onLeave={async id => host.leave(id)}
            onNews={() => host.news()}
            onKeep={async (key, value) => writeStored(key, value)}
            onChart={async ({ ticker, ...rest }) =>
                onChart({ instrument: ticker, ...rest })
            }
            onPrice={async price => onPrice(price)}
            onAlertExit={async id => alerts.remove(id)}
            onDraft={async (name, price) => ticket?.setPrice(name, price)}
            onPicture={sharePicture}
            onOrder={async id => {
                const order = book?.orders.get(id)
                if (order !== undefined) {
                    onOrder(order)
                }
            }}
            onPosition={async exit => {
                const position = positionOf(exit)
                if (position !== undefined) {
                    onPosition(position)
                }
            }}
            onExit={async exit => {
                const position = positionOf(exit)
                const order =
                    'order' in exit ? book?.orders.get(exit.order) : undefined
                if (order !== undefined) {
                    trader?.cancel(order)
                } else if (position !== undefined) {
                    trader?.close(position)
                }
            }}
            onEdit={(id, change) =>
                new Promise<void>(resolve => {
                    const order = book?.orders.get(id)
                    if (trader === null || order === undefined) {
                        resolve()
                    } else {
                        trader.modify(order, change, resolve)
                    }
                })
            }
        />
    )
}
