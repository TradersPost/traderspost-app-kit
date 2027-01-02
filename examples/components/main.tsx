// The components on one page, with what they show while they wait, when there is nothing and when something failed.
// With `?theme=none` in the address the page has only `styles.css`, as in an app with a look of its own.
// `npm run screenshots` takes the pictures of `docs/components.md` from it: a new component goes here and there.
import '@fontsource-variable/inter'
import '@traderspost/react/styles.css'
import {
    AccountBook,
    Capabilities,
    FillWatch,
    type Instrument,
    keyOfPosition,
    OptionChain,
    openAccounts,
    Portfolio,
    PriceAlerts,
    Signals,
    SymbolSearch,
    Watchlist,
} from '@traderspost/accounts'
import {
    alertSignal,
    amountText,
    fillSignal,
    priceOrNone,
} from '@traderspost/accounts/text'
import { Results } from '@traderspost/analytics'
import { ChartGrid, SymbolDetails, TradingChart } from '@traderspost/chart'
import { defineStrategy } from '@traderspost/engine'
import { atr, cross, ema } from '@traderspost/engine/indicators'
import {
    getOut,
    PositionActions,
    QuickTrader,
    Ticket,
    Trader,
} from '@traderspost/orders'
import { type Menu, positionMenu } from '@traderspost/orders/text'
import {
    AccountLine,
    AccountMenu,
    AccountName,
    AccountNames,
    AlertDialog,
    BalanceStrip,
    BrokerLogo,
    Button,
    ChainDialog,
    Check,
    CloseButton,
    Details,
    Dialog,
    Figures,
    InfoButton,
    Logo,
    NumberField,
    OpenOrdersTable,
    OrderHead,
    PastOrdersTable,
    Pending,
    PositionCard,
    PositionsTable,
    Profit,
    Segments,
    SelectField,
    SettingsButton,
    SideBadge,
    SideChoice,
    SignalSettings,
    SignalToasts,
    SignInPage,
    Status,
    SymbolPicker,
    Table,
    Theme,
    ThemeSwitch,
    TopBar,
    Totals,
    useStore,
    WaitingPage,
    WatchlistPanel,
} from '@traderspost/react'
import {
    BreakdownBars,
    HourBars,
    MetricList,
    PnlCalendar,
    PnlCurve,
    QualityNote,
    ResultDialog,
    ResultFilters,
    ResultsTable,
    ResultTotals,
} from '@traderspost/react/analytics'
import {
    LuckChart,
    MeasureTables,
    MonthTable,
    OtherSymbols,
    PerformanceChart,
    RuleFields,
    StrategyFields,
    StudyPanel,
    TestFields,
    TestNotes,
    TestProgress,
} from '@traderspost/react/backtest'
import {
    ChartGridView,
    ChartStage,
    ChartToolbar,
    GridSwitch,
    SymbolDialog,
    useChartStatus,
} from '@traderspost/react/chart'
import {
    ActionMenu,
    FlattenDialog,
    OrderDialog,
    OrderEditor,
    OrderForm,
    ReviewDialog,
    TapButtons,
    TapSwitch,
} from '@traderspost/react/orders'
import { Backtest, Study } from '@traderspost/runner'
import {
    type AnalyticsTrade,
    createClient,
    type Order,
    Scope,
} from '@traderspost/sdk'
import { DialogTitle } from '@traderspost/ui/dialog'
import { type ReactNode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { General } from './General.tsx'

const address = new URLSearchParams(location.search)
if (address.get('theme') !== 'none') {
    await import('@traderspost/ui/theme.css')
}

// The mock that `start.ts` runs. With an account of your own, leave out `baseUrl` and give your own token.
const client = createClient({
    baseUrl: 'http://127.0.0.1:8892',
    token: 'mock-token',
})
const AAPL = {
    symbol: 'AAPL',
    assetClass: 'us_equity',
    about: 'Apple Inc.',
} as const

const { stream, accounts } = await openAccounts(client, [
    Scope.ReadTrading,
    Scope.WriteTradingPaper,
])
const book = new AccountBook(client, stream)
book.follow(accounts[0], AAPL)
const capabilities = new Capabilities(client, () => book.changed())
await capabilities.of(accounts[0], 'us_equity')
const trader = new Trader(client, book)
const symbols = new SymbolSearch(client)
const priceNow = () => {
    const position = book.positions.get(keyOfPosition(AAPL))

    return position === undefined ? null : book.priceOf(position)
}
const ticket = new Ticket({
    book,
    trader,
    capabilities,
    priceOf: priceNow,
    pointValueOf: () => 1,
})
ticket.trade(AAPL).then(() => ticket.set({ quantity: '10' }))
const portfolio = new Portfolio(client, stream, accounts)
const chart = new TradingChart({
    client,
    stream,
    book,
    account: accounts[0],
    ticker: AAPL,
})
const makeChart = (
    ticker: Instrument,
    timeframe: string,
    key: string,
): TradingChart =>
    new TradingChart({
        client,
        stream,
        book,
        account: accounts[0],
        ticker,
        timeframe,
        key,
    })
const grid = new ChartGrid({
    first: makeChart(AAPL, '5', 'example-grid-1'),
    make: ({ ticker, timeframe, key }) => makeChart(ticker, timeframe, key),
    key: 'example-grid',
})
if (grid.layout === '1') {
    grid.setLayout('2h')
    grid.charts[1]?.choose({ timeframe: '60' })
}
const quick = new QuickTrader({ client, book, capabilities })
const actions = new PositionActions({
    book,
    trader,
    capabilities,
    minMoveOf: () => 0.01,
})
const theme = new Theme()
const colorChart = () => {
    for (const one of [chart, ...grid.all]) {
        one.setLight(theme.isLight)
    }
}
theme.onChange(colorChart)
colorChart()
const watchlist = new Watchlist(client, stream, {
    start: [
        AAPL,
        {
            symbol: 'NVDA',
            assetClass: 'us_equity',
            about: 'NVIDIA Corporation',
        },
        { symbol: 'BTC-USD', assetClass: 'crypto', about: 'Bitcoin' },
    ],
})
watchlist.follow(accounts[0])
const signals = new Signals()
const results = new Results(client, { range: 'last_90_days' })
stream.analytics(() => results.refresh())
const averages = defineStrategy({
    name: 'Two averages',
    description: 'Follows the trend, and gets out when it turns or at a loss.',
    inputs: {
        fast: { kind: 'number', default: 9, min: 1 },
        slow: { kind: 'number', default: 21, min: 1 },
        sides: { kind: 'choice', default: 'both', choices: ['both', 'long'] },
        stopLoss: { kind: 'switch', default: true, label: 'Stop loss' },
    },
    settings: { commission: { perOrder: 1 }, slippage: 1 },
    start({ inputs, orders }) {
        const fast = ema(inputs.fast)
        const slow = ema(inputs.slow)
        const range = atr(14)
        const crossed = cross()

        return bar => {
            const exit = inputs.stopLoss
                ? { stopLoss: { points: 2 * range.next(bar) } }
                : {}
            const went = crossed.next(
                fast.next(bar.close),
                slow.next(bar.close),
            )
            if (went === 'up') {
                orders.enter('long', exit)
            } else if (went === 'down' && inputs.sides === 'both') {
                orders.enter('short', exit)
            } else if (went === 'down') {
                orders.close()
            }
        }
    },
})
const backtest = new Backtest(client, {
    strategy: averages,
    ticker: AAPL,
    account: null,
    timeframe: '1h',
    session: 'regular',
    from: '2026-01-02',
    to: '2026-06-30',
    inputs: {},
    settings: {},
})
const study = new Study(backtest)
const alerts = new PriceAlerts(stream, {
    onReached: reached => signals.tell(alertSignal(reached)),
})
alerts.follow(accounts[0])
new FillWatch(book, (order, quantity, account) =>
    signals.tell(fillSignal(order, quantity, account)),
)
chart.overlay.connect({
    alerts: () => alerts.of(AAPL),
    onAlertExit: id => alerts.remove(id),
})
alerts.onChange(() => chart.overlay.draw())
/** Books that stay as they are, for what is shown then. */
const loading = new AccountBook(client, stream)
const failed = Object.assign(new AccountBook(client, stream), {
    account: accounts[0],
    read: 'failed',
})

const Part = ({
    name,
    isWide = false,
    children,
}: {
    name: string
    isWide?: boolean
    children: ReactNode
}) => (
    <section className={isWide ? 'all' : ''}>
        <p className="title">{name}</p>
        <div data-part={name}>{children}</div>
    </section>
)

const Heading = ({ children }: { children: ReactNode }) => (
    <h2 className="all">{children}</h2>
)

type Open =
    | { kind: 'chain'; chain: OptionChain }
    | { kind: 'symbol'; details: SymbolDetails }
    | { kind: 'order' | 'edit'; order: Order }
    | { kind: 'menu'; menu: Menu }
    | { kind: 'result'; trade: AnalyticsTrade }
    | { kind: 'flatten' | 'dialog' | 'alert' }

function Page() {
    useStore(book, 250)
    useStore(portfolio, 250)
    const [status, kind] = useChartStatus(chart)
    const [open, setOpen] = useState<Open | null>(null)
    const [side, setSide] = useState('buy')
    const [max, setMax] = useState('100')
    const [timeframe, setTimeframe] = useState('5')
    const close = () => setOpen(null)
    const { account } = book
    const [newest] = book.orders.values()
    const showSymbol = () =>
        setOpen({
            kind: 'symbol',
            details: new SymbolDetails(
                client,
                stream,
                { account, ticker: AAPL },
                AAPL,
            ),
        })

    return (
        <>
            <Heading>Orders</Heading>
            <Part name="OrderForm">
                <OrderForm ticket={ticket} book={book} />
            </Part>
            <Part name="TapButtons">
                <TapButtons
                    quick={quick}
                    account={account}
                    instrument={AAPL}
                    quantity="10"
                />
            </Part>
            <Part name="TapSwitch">
                <TapSwitch
                    quick={quick}
                    account={account}
                    instrument={AAPL}
                    max={max}
                    onMax={setMax}
                />
            </Part>
            <Part name="ReviewDialog, FlattenDialog">
                <div className="row">
                    <Button onClick={() => trader.closeAll()}>Close all</Button>
                    <Button onClick={() => setOpen({ kind: 'flatten' })}>
                        Flatten
                    </Button>
                </div>
            </Part>
            <Heading>Positions and accounts</Heading>
            <Part name="PositionsTable" isWide>
                <PositionsTable
                    book={book}
                    onOpen={showSymbol}
                    onSymbol={showSymbol}
                    actions={position => (
                        <>
                            <Button
                                size="small"
                                aria-label={`More: ${position.symbol}`}
                                onClick={({ clientX: x, clientY: y }) =>
                                    setOpen({
                                        kind: 'menu',
                                        menu: positionMenu(
                                            position,
                                            actions.of(position),
                                            { x, y },
                                        ),
                                    })
                                }
                            >
                                ⋯
                            </Button>
                            <Button
                                size="small"
                                aria-label={`Close: ${position.symbol}`}
                                onClick={() => trader.close(position)}
                            >
                                Close
                            </Button>
                        </>
                    )}
                />
            </Part>
            <Part name="OpenOrdersTable" isWide>
                <OpenOrdersTable
                    book={book}
                    onOpen={order => setOpen({ kind: 'order', order })}
                />
            </Part>
            <Part name="PastOrdersTable" isWide>
                <PastOrdersTable
                    book={book}
                    onOpen={order => setOpen({ kind: 'order', order })}
                />
            </Part>
            <Part name="Loading">
                <PositionsTable book={loading} />
            </Part>
            <Part name="Failed">
                <PositionsTable book={failed} />
            </Part>
            <Part name="Table" isWide>
                <Table
                    cards="named"
                    rows={portfolio.books}
                    keyOfRow={one => one.account.key}
                    columns={[
                        {
                            name: 'Account',
                            isHead: true,
                            cell: one => <AccountName account={one.account} />,
                        },
                        {
                            name: 'Value',
                            isNumber: true,
                            cell: ({ balance: { now } }) =>
                                now === null ? (
                                    <Pending width="8ch" />
                                ) : (
                                    priceOrNone(now.value)
                                ),
                        },
                        {
                            name: 'Positions',
                            isNumber: true,
                            cell: ({ positions }) => amountText(positions.size),
                        },
                    ]}
                />
            </Part>
            <Part name="BalanceStrip" isWide>
                <BalanceStrip book={book} />
            </Part>
            <Part name="Totals">
                <Totals portfolio={portfolio} books={portfolio.of('paper')} />
            </Part>
            <Part name="PositionCard">
                <PositionCard book={book} instrument={AAPL} />
            </Part>
            <Part name="AccountMenu">
                <AccountMenu
                    accounts={accounts}
                    chosen={account}
                    onChoose={one => {
                        book.follow(one, AAPL)
                        ticket.trade(AAPL)
                    }}
                />
            </Part>
            <Part name="AccountLine, AccountName, AccountNames">
                <AccountLine account={account} />
                <div className="row">
                    <AccountName account={account} />
                    <AccountNames accounts={accounts} />
                </div>
            </Part>
            <Heading>Market</Heading>
            <Part name="ChartStage, ChartToolbar" isWide>
                <div className="chart">
                    <ChartStage
                        chart={chart}
                        toolbar={
                            <ChartToolbar
                                chart={chart}
                                find={(text, one) => symbols.find(text, one)}
                            />
                        }
                    />
                </div>
            </Part>
            <Part name="ChartGridView, GridSwitch" isWide>
                <GridSwitch grid={grid} />
                <div className="chart">
                    <ChartGridView grid={grid} />
                </div>
            </Part>
            <Part name="SymbolPicker">
                <SymbolPicker
                    account={account}
                    symbol="AAPL"
                    find={(text, one) => symbols.find(text, one)}
                    onPick={showSymbol}
                />
            </Part>
            <Part name="WatchlistPanel">
                <WatchlistPanel
                    watchlist={watchlist}
                    account={account}
                    find={(text, one) => symbols.find(text, one)}
                    chosen={AAPL}
                    onSymbol={showSymbol}
                />
            </Part>
            <Part name="AlertDialog, SignalToasts">
                <Button onClick={() => setOpen({ kind: 'alert' })}>
                    Set an alert
                </Button>
            </Part>
            <Part name="SignalSettings">
                <SignalSettings signals={signals} />
            </Part>
            <Part name="ChainDialog, SymbolDialog">
                <div className="row">
                    <Button
                        onClick={() =>
                            setOpen({
                                kind: 'chain',
                                chain: new OptionChain(
                                    client,
                                    stream,
                                    account,
                                    AAPL,
                                ),
                            })
                        }
                    >
                        Options
                    </Button>
                    <Button onClick={showSymbol}>Symbol</Button>
                </div>
            </Part>
            <Heading>Results</Heading>
            <Part name="ResultFilters" isWide>
                <ResultFilters results={results} accounts={accounts} />
            </Part>
            <Part name="ResultTotals, QualityNote" isWide>
                <ResultTotals results={results} />
                <QualityNote results={results} accounts={accounts} />
            </Part>
            <Part name="PnlCurve" isWide>
                <PnlCurve results={results} />
            </Part>
            <Part name="PnlCalendar">
                <PnlCalendar results={results} />
            </Part>
            <Part name="BreakdownBars">
                <BreakdownBars results={results} accounts={accounts} />
            </Part>
            <Part name="HourBars">
                <HourBars results={results} />
            </Part>
            <Part name="MetricList" isWide>
                <MetricList results={results} />
            </Part>
            <Part name="ResultsTable, ResultDialog" isWide>
                <ResultsTable
                    results={results}
                    accounts={accounts}
                    onOpen={trade => setOpen({ kind: 'result', trade })}
                />
            </Part>
            <Heading>Tests of a strategy</Heading>
            <Part name="StrategyFields">
                <StrategyFields test={backtest} strategies={[averages]} />
            </Part>
            <Part name="TestFields">
                <TestFields test={backtest} />
            </Part>
            <Part name="RuleFields">
                <RuleFields test={backtest} />
            </Part>
            <Part name="OtherSymbols">
                <OtherSymbols
                    test={backtest}
                    account={accounts[0]}
                    find={(typed, one) => symbols.find(typed, one)}
                />
            </Part>
            <Part name="PerformanceChart" isWide>
                <PerformanceChart test={backtest} />
            </Part>
            <Part name="MonthTable" isWide>
                <MonthTable test={backtest} />
            </Part>
            <Part name="MeasureTables" isWide>
                <MeasureTables test={backtest} />
            </Part>
            <Part name="LuckChart" isWide>
                <LuckChart test={backtest} />
            </Part>
            <Part name="StudyPanel" isWide>
                <StudyPanel
                    study={study}
                    allows={({ fast, slow }) => Number(fast) < Number(slow)}
                />
            </Part>
            <Part name="TestNotes, TestProgress" isWide>
                <div className="stack">
                    <TestProgress test={backtest} />
                    <ResultTotals results={backtest.results} />
                    <PnlCurve results={backtest.results} />
                    <TestNotes test={backtest} />
                </div>
            </Part>
            <Heading>General components</Heading>
            <Part name="General components" isWide>
                <General book={book} />
            </Part>
            <Heading>Buttons and fields</Heading>
            <Part name="Button, CloseButton, InfoButton" isWide>
                <div className="row">
                    <Button>Plain</Button>
                    <Button look="main">Main</Button>
                    <Button look="danger">Danger</Button>
                    <Button look="buy">Buy</Button>
                    <Button look="sell">Sell</Button>
                    <Button size="small">Small</Button>
                    <Button disabled>Disabled</Button>
                    <Button look="link">Link</Button>
                    <InfoButton label="AAPL" onClick={showSymbol} />
                    <CloseButton label="Close" />
                </div>
            </Part>
            <Part name="NumberField, SelectField, Check">
                <div className="fields">
                    <NumberField label="Quantity" placeholder="Optional" />
                    <SelectField
                        label="Duration"
                        options={[
                            ['day', 'Day'],
                            ['gtc', 'Until canceled'],
                        ]}
                    />
                    <Check label="Extended hours" defaultChecked />
                </div>
            </Part>
            <Part name="Segments, SideChoice">
                <Segments
                    label="Timeframe"
                    name="timeframe"
                    value={timeframe}
                    options={[
                        ['1', '1m'],
                        ['5', '5m'],
                        ['60', '1h'],
                    ]}
                    onChoose={setTimeframe}
                />
                <br />
                <SideChoice
                    value={side}
                    options={[
                        ['buy', 'Buy'],
                        ['sell', 'Sell'],
                    ]}
                    onChoose={setSide}
                />
            </Part>
            <Part name="Dialog, OrderHead, Figures, Details">
                <Button onClick={() => setOpen({ kind: 'dialog' })}>
                    A dialog of your own
                </Button>
            </Part>
            <Heading>The page</Heading>
            <Part name="TopBar, StatusLight" isWide>
                <TopBar status={status} kind={kind} onSignOut={close} />
            </Part>
            <Part name="SettingsButton">
                <SettingsButton theme={theme} signals={signals} />
            </Part>
            <Part name="ThemeSwitch">
                <ThemeSwitch theme={theme} />
            </Part>
            <Part name="Logo, BrokerLogo">
                <div className="row">
                    <Logo className="logo" />
                    {['Tradovate', 'TradeStation', 'Alpaca', 'Coinbase'].map(
                        name => (
                            <BrokerLogo key={name} name={name} />
                        ),
                    )}
                </div>
            </Part>
            <Part name="Profit, Status, SideBadge, Pending">
                <div className="row">
                    <Profit amount={128.4} />
                    <Profit amount={-32.1} />
                    {newest !== undefined && <Status order={newest} />}
                    <SideBadge side="buy" />
                    <SideBadge side="sell" />
                    <Pending width="8ch" />
                </div>
            </Part>
            {open?.kind === 'chain' && (
                <ChainDialog
                    chain={open.chain}
                    price={priceNow()}
                    onPick={async (contract, picked, price) => {
                        close()
                        await ticket.trade(contract)
                        ticket.set({
                            side: picked,
                            type: 'limit',
                            limit: price,
                        })
                    }}
                    onClose={close}
                />
            )}
            {open?.kind === 'symbol' && (
                <SymbolDialog
                    details={open.details}
                    book={book}
                    onOrder={order => setOpen({ kind: 'order', order })}
                    onClose={close}
                />
            )}
            {open?.kind === 'order' && (
                <OrderDialog
                    order={open.order}
                    book={book}
                    trader={trader}
                    capabilities={capabilities}
                    onOrder={order => setOpen({ kind: 'order', order })}
                    onSymbol={showSymbol}
                    onEdit={order => setOpen({ kind: 'edit', order })}
                    onClose={close}
                />
            )}
            {open?.kind === 'edit' && (
                <OrderEditor
                    order={open.order}
                    book={book}
                    trader={trader}
                    capabilities={capabilities}
                    onClose={close}
                />
            )}
            {open?.kind === 'result' && (
                <ResultDialog
                    trade={open.trade}
                    account={accounts.find(
                        ({ id }) => id === open.trade.connectionAccountId,
                    )}
                    onClose={close}
                />
            )}
            {open?.kind === 'menu' && (
                <ActionMenu menu={open.menu} onClose={close} />
            )}
            {open?.kind === 'dialog' && newest !== undefined && (
                <Dialog isLight onClose={close}>
                    <div className="row">
                        <DialogTitle>
                            <OrderHead one={newest} />
                        </DialogTitle>
                        <CloseButton label="Close" onClick={close} />
                    </div>
                    <Figures
                        figures={[
                            { name: 'Profit', value: '+$128.40', way: 'up' },
                            { name: 'Fee', value: null },
                        ]}
                    />
                    <Details
                        details={[
                            { name: 'Account', value: account.label },
                            {
                                name: 'Limit price',
                                before: '$180.00',
                                value: '$182.50',
                            },
                        ]}
                    />
                </Dialog>
            )}
            {open?.kind === 'alert' && (
                <AlertDialog
                    alerts={alerts}
                    instrument={AAPL}
                    price={priceNow()}
                    onClose={close}
                />
            )}
            {open?.kind === 'flatten' && (
                <FlattenDialog
                    title="Flatten this account"
                    text="Its orders are canceled and its positions are closed."
                    books={[book]}
                    onAnswer={isYes => {
                        close()
                        if (isYes) {
                            getOut(client, book).catch(console.error)
                        }
                    }}
                />
            )}
            <ReviewDialog confirmation={trader.confirmation} />
            <SignalToasts signals={signals} onSymbol={showSymbol} />
        </>
    )
}

const root = document.getElementById('page')
if (root === null) {
    throw new Error('index.html has no element with the id "page".')
}
/** `?page=sign-in` and `?page=waiting` have the whole page to themselves. */
const pages: Record<string, ReactNode> = {
    'sign-in': (
        <SignInPage
            title="Your words here."
            lead="What your app does, in a sentence or two."
            help="What it can do with the accounts, and what it cannot."
            reason={null}
            onSignIn={() => Promise.resolve()}
        />
    ),
    waiting: (
        <WaitingPage
            why="The API gave no answer."
            onSignOut={() => location.reload()}
        />
    ),
}
createRoot(root).render(pages[address.get('page') ?? ''] ?? <Page />)
