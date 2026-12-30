// The components on one page, with what they show while they wait, when there is nothing and when something failed.
// With `?theme=none` in the address the page has only `styles.css`, as in an app with a look of its own.
import '@traderspost/react/styles.css'
import {
    AccountBook,
    Capabilities,
    keyOfPosition,
    OptionChain,
    openAccounts,
    SymbolSearch,
} from '@traderspost/accounts'
import { SymbolDetails } from '@traderspost/chart'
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
    AccountNames,
    BalanceStrip,
    Button,
    ChainDialog,
    Check,
    CloseButton,
    InfoButton,
    NumberField,
    OpenOrdersTable,
    PastOrdersTable,
    PositionCard,
    PositionsTable,
    Segments,
    StatusLight,
    SymbolPicker,
    useStore,
} from '@traderspost/react'
import { SymbolDialog } from '@traderspost/react/chart'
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
import { createClient, type Order, Scope } from '@traderspost/sdk'
import { type ReactNode, useState } from 'react'
import { createRoot } from 'react-dom/client'

if (new URLSearchParams(location.search).get('theme') !== 'none') {
    await import('@traderspost/react/theme.css')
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
ticket.trade(AAPL)
const quick = new QuickTrader({ client, book, capabilities })
const actions = new PositionActions({
    book,
    trader,
    capabilities,
    minMoveOf: () => 0.01,
})
/** Books that stay as they are, for what is shown then. */
const loading = new AccountBook(client, stream)
const failed = Object.assign(new AccountBook(client, stream), {
    account: accounts[0],
    read: 'failed',
})

const Part = ({
    title,
    isWide = false,
    children,
}: {
    title: string
    isWide?: boolean
    children: ReactNode
}) => (
    <section className={isWide ? 'all' : ''}>
        <p className="title">{title}</p>
        {children}
    </section>
)

type Open =
    | { kind: 'chain'; chain: OptionChain }
    | { kind: 'symbol'; details: SymbolDetails }
    | { kind: 'order' | 'edit'; order: Order }
    | { kind: 'menu'; menu: Menu }
    | { kind: 'flatten' }

function Page() {
    useStore(book, 250)
    const [open, setOpen] = useState<Open | null>(null)
    const [side, setSide] = useState('5')
    const [max, setMax] = useState('100')
    const close = () => setOpen(null)
    const { account } = book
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
            <Part title="Button, CloseButton, InfoButton">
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
            <Part title="Segments, Check, NumberField, StatusLight">
                <div className="row">
                    <Segments
                        label="Timeframe"
                        name="timeframe"
                        value={side}
                        options={[
                            ['1', '1m'],
                            ['5', '5m'],
                            ['60', '1h'],
                        ]}
                        onChoose={setSide}
                    />
                    <Check label="Extended hours" defaultChecked />
                    <NumberField label="Quantity" placeholder="Optional" />
                    <StatusLight text="Live" kind="live" />
                </div>
            </Part>
            <Part title="AccountMenu, SymbolPicker">
                <div className="row">
                    <AccountMenu
                        accounts={accounts}
                        chosen={account}
                        onChoose={one => {
                            book.follow(one, AAPL)
                            ticket.trade(AAPL)
                        }}
                    />
                    <SymbolPicker
                        account={account}
                        symbol="AAPL"
                        find={(text, one) => symbols.find(text, one)}
                        onPick={showSymbol}
                    />
                </div>
            </Part>
            <Part title="AccountLine, AccountNames">
                <AccountLine account={account} />
                <AccountNames accounts={accounts} />
            </Part>
            <Part title="BalanceStrip" isWide>
                <BalanceStrip book={book} />
                <BalanceStrip book={loading} />
            </Part>
            <Part title="PositionsTable" isWide>
                <PositionsTable
                    book={book}
                    onOpen={showSymbol}
                    onSymbol={showSymbol}
                    actions={position => (
                        <>
                            <Button
                                size="small"
                                aria-label="More"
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
                                onClick={() => trader.close(position)}
                            >
                                Close
                            </Button>
                        </>
                    )}
                />
            </Part>
            <Part title="OpenOrdersTable" isWide>
                <OpenOrdersTable
                    book={book}
                    onOpen={order => setOpen({ kind: 'order', order })}
                />
            </Part>
            <Part title="PastOrdersTable" isWide>
                <PastOrdersTable book={book} />
            </Part>
            <Part title="A table on its way">
                <PositionsTable book={loading} />
            </Part>
            <Part title="A table that could not be read">
                <PositionsTable book={failed} />
            </Part>
            <Part title="OrderForm">
                <OrderForm ticket={ticket} book={book} />
            </Part>
            <Part title="PositionCard, TapButtons, TapSwitch">
                <PositionCard book={book} instrument={AAPL} />
                <br />
                <TapButtons
                    quick={quick}
                    account={account}
                    instrument={AAPL}
                    quantity="10"
                />
                <br />
                <TapSwitch
                    quick={quick}
                    account={account}
                    instrument={AAPL}
                    max={max}
                    onMax={setMax}
                />
            </Part>
            <Part title="ChainDialog, SymbolDialog, FlattenDialog, ReviewDialog">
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
                    <Button onClick={() => setOpen({ kind: 'flatten' })}>
                        Flatten
                    </Button>
                    <Button onClick={() => trader.closeAll()}>Close all</Button>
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
            {open?.kind === 'menu' && (
                <ActionMenu menu={open.menu} onClose={close} />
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
        </>
    )
}

const root = document.getElementById('page')
if (root === null) {
    throw new Error('index.html has no element with the id "page".')
}
createRoot(root).render(<Page />)
