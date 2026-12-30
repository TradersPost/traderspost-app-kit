import { TIMEFRAMES } from '@traderspost/chart'
import {
    AccountMenu,
    BalanceStrip,
    Button,
    CONNECT_PAGE,
    OpenOrdersTable,
    PositionsTable,
    Segments,
    SymbolPicker,
    TopBar,
    useStore,
} from '@traderspost/react'
import {
    ChartStage,
    ChartToolbar,
    useChartStatus,
} from '@traderspost/react/chart'
import { OrderForm, ReviewDialog } from '@traderspost/react/orders'
import type { ReactNode } from 'react'
import { type App, symbols } from './app.ts'
import { signIn } from './sign-in.ts'

/** The page of somebody who is signed in. */
export function Page({ app, logo }: { app: App; logo: ReactNode }) {
    const { accounts, book, chart, ticket, trader } = app
    const { market } = chart
    useStore(market)
    const { account, ticker } = market
    const [status, kind] = useChartStatus(chart)

    return (
        <div className="page">
            <TopBar
                logo={logo}
                status={status}
                kind={kind}
                onSignOut={() => signIn.end()}
            >
                <SymbolPicker
                    account={account}
                    symbol={ticker.symbol}
                    find={(text, one) => symbols.find(text, one)}
                    onPick={picked => app.choose({ ticker: picked })}
                />
                <Segments
                    label="Timeframe"
                    name="timeframe"
                    value={market.timeframe}
                    options={Object.entries(TIMEFRAMES)}
                    onChoose={timeframe => app.choose({ timeframe })}
                />
                {account.id === undefined ? (
                    <a href={CONNECT_PAGE} target="_blank" rel="noreferrer">
                        Connect a broker
                    </a>
                ) : (
                    <AccountMenu
                        accounts={accounts}
                        chosen={account}
                        onChoose={one => app.choose({ account: one })}
                    />
                )}
            </TopBar>
            <ChartStage
                chart={chart}
                toolbar={
                    <ChartToolbar
                        chart={chart}
                        find={(text, one) => symbols.find(text, one)}
                    />
                }
            />
            <aside className="trade">
                <OrderForm ticket={ticket} book={book} />
            </aside>
            {account.id !== undefined && <Holdings app={app} />}
            <ReviewDialog confirmation={trader.confirmation} />
        </div>
    )
}

/** What the account is worth, its positions and the orders that wait. */
function Holdings({ app }: { app: App }) {
    const { book, trader, notice } = app
    useStore(book, 100)
    useStore(notice)
    const { canTrade } = book.account

    return (
        <section className="account" aria-label="Positions and orders">
            <BalanceStrip book={book} />
            <output>{notice.text}</output>
            <PositionsTable
                book={book}
                onSymbol={one => app.choose({ ticker: { ...one, about: '' } })}
                actions={position =>
                    canTrade && (
                        <Button
                            size="small"
                            aria-label={`Close ${position.symbol}`}
                            onClick={() => trader.close(position)}
                        >
                            Close
                        </Button>
                    )
                }
            />
            <OpenOrdersTable
                book={book}
                actions={order =>
                    canTrade && (
                        <Button
                            size="small"
                            aria-label={`Cancel ${order.symbol}`}
                            onClick={() => trader.cancel(order)}
                        >
                            Cancel
                        </Button>
                    )
                }
            />
        </section>
    )
}
