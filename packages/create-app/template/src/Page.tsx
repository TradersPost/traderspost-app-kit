import { TIMEFRAMES } from '@traderspost/chart'
import {
    AccountMenu,
    BalanceStrip,
    Button,
    CONNECT_PAGE,
    OpenOrdersTable,
    PastOrdersTable,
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
import { Card, CardContent } from '@traderspost/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@traderspost/ui/tabs'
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
            <Card className="chart">
                <ChartStage
                    chart={chart}
                    toolbar={
                        <ChartToolbar
                            chart={chart}
                            find={(text, one) => symbols.find(text, one)}
                        />
                    }
                />
            </Card>
            <Card className="trade">
                <CardContent>
                    <OrderForm ticket={ticket} book={book} />
                </CardContent>
            </Card>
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
            <Card>
                <CardContent className="holdings">
                    <BalanceStrip book={book} />
                    <output>{notice.text}</output>
                    <Tabs defaultValue="positions">
                        <TabsList>
                            <TabsTrigger value="positions">
                                Positions
                            </TabsTrigger>
                            <TabsTrigger value="orders">Orders</TabsTrigger>
                            <TabsTrigger value="history">History</TabsTrigger>
                        </TabsList>
                        <TabsContent value="positions">
                            <PositionsTable
                                book={book}
                                onSymbol={one =>
                                    app.choose({
                                        ticker: { ...one, about: '' },
                                    })
                                }
                                actions={position =>
                                    canTrade && (
                                        <Button
                                            size="small"
                                            aria-label={`Close ${position.symbol}`}
                                            onClick={() =>
                                                trader.close(position)
                                            }
                                        >
                                            Close
                                        </Button>
                                    )
                                }
                            />
                        </TabsContent>
                        <TabsContent value="orders">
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
                        </TabsContent>
                        <TabsContent value="history">
                            <PastOrdersTable book={book} />
                        </TabsContent>
                    </Tabs>
                </CardContent>
            </Card>
        </section>
    )
}
