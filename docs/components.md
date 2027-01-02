# The components

What [`@traderspost/react`](../packages/react) has for a trading app, with how each looks and how to write it. All accounts and prices in the
pictures are invented.

**With an AI coding agent,** name the ones you want: "Put a `PositionsTable` and an `OrderForm` beside the chart." It finds how they work here and in
the [README of the package](../packages/react/README.md), and all of them at work in [one page](../examples/components/main.tsx). To see that page:

```bash
npm run example:components
```

- **[General components](#general-components):** cards, tabs, a sidebar, menus, fields and more, from `@traderspost/ui`
- **[Orders](#orders):** [`OrderForm`](#orderform), [`ReviewDialog`](#reviewdialog), [`TapButtons`](#tapbuttons), [`TapSwitch`](#tapswitch), [`FlattenDialog`](#flattendialog), [`OrderDialog`](#orderdialog), [`OrderEditor`](#ordereditor), [`ActionMenu`](#actionmenu)
- **[Positions and accounts](#positions-and-accounts):** [`PositionsTable`](#positionstable), [`OpenOrdersTable`](#openorderstable), [`PastOrdersTable`](#pastorderstable), [`Table`](#table), [`BalanceStrip`](#balancestrip), [`Totals`](#totals), [`PositionCard`](#positioncard), [`AccountMenu`](#accountmenu), [`AccountLine`](#accountline-accountname-accountnames), [`AccountName`](#accountline-accountname-accountnames), [`AccountNames`](#accountline-accountname-accountnames)
- **[Market](#market):** [`ChartStage`](#chartstage), [`ChartToolbar`](#charttoolbar-shortcutdialog), [`ShortcutDialog`](#charttoolbar-shortcutdialog), [`IndicatorDialog`](#indicatordialog), [`CompareDialog`](#comparedialog), [`ReplayBar`](#replaybar), [`ChartGridView`](#chartgridview-gridswitch), [`GridSwitch`](#chartgridview-gridswitch), [`SymbolDialog`](#symboldialog), [`SymbolPicker`](#symbolpicker), [`ChainDialog`](#chaindialog), [`WatchlistPanel`](#watchlistpanel)
- **[Alerts and sounds](#alerts-and-sounds):** [`AlertDialog`](#alertdialog), [`SignalToasts`](#signaltoasts), [`SignalSettings`](#signalsettings)
- **[Results](#results):** [`ResultFilters`](#resultfilters), [`ResultTotals`](#resulttotals-qualitynote), [`QualityNote`](#resulttotals-qualitynote), [`PnlCurve`](#pnlcurve), [`PnlCalendar`](#pnlcalendar), [`BreakdownBars`](#breakdownbars), [`HourBars`](#hourbars), [`MetricList`](#metriclist), [`ResultsTable`](#resultstable-resultdialog), [`ResultDialog`](#resultstable-resultdialog)
- **[Tests of a strategy](#tests-of-a-strategy):** [`StrategyFields`](#strategyfields), [`TestFields`](#testfields), [`RuleFields`](#rulefields), [`OtherSymbols`](#othersymbols), [`PerformanceChart`](#performancechart), [`MonthTable`](#monthtable), [`MeasureTables`](#measuretables), [`LuckChart`](#luckchart), [`StudyPanel`](#studypanel), [`TestProgress`](#testprogress-testnotes), [`TestNotes`](#testprogress-testnotes)
- **[The page](#the-page):** [`SignInPage`](#signinpage), [`WaitingPage`](#waitingpage), [`TopBar`](#topbar-statuslight), [`StatusLight`](#topbar-statuslight), [`Logo`](#logo-brokerlogo), [`BrokerLogo`](#logo-brokerlogo), [`Theme`](#theme-themeswitch), [`ThemeSwitch`](#theme-themeswitch), [`SettingsButton`](#settingsbutton)
- **[Buttons, fields and dialogs](#buttons-fields-and-dialogs):** [`Button`](#button-closebutton-infobutton), [`CloseButton`](#button-closebutton-infobutton), [`InfoButton`](#button-closebutton-infobutton), [`NumberField`](#numberfield-selectfield-check), [`SelectField`](#numberfield-selectfield-check), [`Check`](#numberfield-selectfield-check), [`Segments`](#segments-sidechoice), [`SideChoice`](#segments-sidechoice), [`Dialog`](#dialog-orderhead-figures-details), [`OrderHead`](#dialog-orderhead-figures-details), [`Figures`](#dialog-orderhead-figures-details), [`Details`](#dialog-orderhead-figures-details), [`Profit`](#profit-status-sidebadge-pending), [`Status`](#profit-status-sidebadge-pending), [`SideBadge`](#profit-status-sidebadge-pending), [`Pending`](#profit-status-sidebadge-pending)

What `book`, `ticket`, `trader` and the others are is in the READMEs of [`accounts`](../packages/accounts), [`orders`](../packages/orders),
[`analytics`](../packages/analytics) and [`chart`](../packages/chart). Colors, your own look and other frameworks: see [Your own look](../packages/react/README.md#your-own-look).

## Orders

From `@traderspost/react/orders`. An order is only sent after a yes in `ReviewDialog`, or by a tap while `TapSwitch` is on.

### OrderForm

The whole order form of a `Ticket`: only the order types and fields the broker takes, the size worked out from a risk, exits, and what it costs. What you put in it is above the fields.

<img src="components/order-form.png" width="480" alt="OrderForm">

```tsx
;<OrderForm ticket={ticket} book={book} />
```

### ReviewDialog

Asks before anything is sent. When a position with open exits is closed, the person chooses whether those are canceled first.

<img src="components/review.png" width="480" alt="ReviewDialog">

```tsx
;<ReviewDialog confirmation={trader.confirmation} />
```

### TapButtons

Buy, sell, reverse and flatten at one tap. They do nothing until the person turned them on.

<img src="components/tap-buttons.png" width="480" alt="TapButtons">

```tsx
;<TapButtons
    quick={quick}
    account={account}
    instrument={ticker}
    quantity="10"
/>
```

### TapSwitch

Turns one-tap trading on, for one symbol in one account and up to a size.

<img src="components/tap-switch.png" width="480" alt="TapSwitch">

```tsx
;<TapSwitch
    quick={quick}
    account={account}
    instrument={ticker}
    max={max}
    onMax={setMax}
/>
```

### FlattenDialog

Asks before whole accounts are closed, with what is in them.

<img src="components/flatten.png" width="480" alt="FlattenDialog">

```tsx
;<FlattenDialog
    title="Flatten this account"
    text="Its orders are canceled and its positions are closed."
    books={[book]}
    onAnswer={isYes => {
        /* `getOut(client, book)` on a yes */
    }}
/>
```

### OrderDialog

An order with its exits and its history, and buttons to change or cancel it.

<img src="components/order.png" width="480" alt="OrderDialog">

```tsx
;<OrderDialog
    order={order}
    book={book}
    trader={trader}
    capabilities={capabilities}
    onOrder={openOrder}
    onSymbol={openSymbol}
    onEdit={editOrder}
    onClose={close}
/>
```

### OrderEditor

A form to change an order that waits. The change is reviewed too before it is sent.

<img src="components/order-editor.png" width="480" alt="OrderEditor">

```tsx
;<OrderEditor
    order={order}
    book={book}
    trader={trader}
    capabilities={capabilities}
    onClose={close}
/>
```

### ActionMenu

A menu at a place on the page, such as what can be done with a position (`positionMenu` of `@traderspost/orders/text`).

<img src="components/action-menu.png" width="250" alt="ActionMenu">

```tsx
;<ActionMenu
    menu={positionMenu(position, actions.of(position), { x, y })}
    onClose={close}
/>
```

## Positions and accounts

From `@traderspost/react`. The tables say so while they load, when there is nothing, and when it could not be read. On a phone they are lists of cards.

### PositionsTable

What an account holds, with live profit. Your buttons go in `actions`.

<img src="components/positions.png" width="900" alt="PositionsTable">

```tsx
;<PositionsTable
    book={book}
    onOpen={openPosition}
    onSymbol={openSymbol}
    actions={position => <Button size="small">Close</Button>}
/>
```

### OpenOrdersTable

The orders that wait.

<img src="components/open-orders.png" width="900" alt="OpenOrdersTable">

```tsx
;<OpenOrdersTable book={book} onOpen={openOrder} />
```

### PastOrdersTable

The orders that were filled, canceled or rejected.

<img src="components/past-orders.png" width="900" alt="PastOrdersTable">

```tsx
;<PastOrdersTable book={book} onOpen={openOrder} />
```

### Table

The table under those, for rows of your own.

<img src="components/table.png" width="900" alt="Table">

```tsx
;<Table
    rows={portfolio.books}
    keyOfRow={one => one.account.key}
    columns={[
        {
            name: 'Account',
            isHead: true,
            cell: one => <AccountName account={one.account} />,
        },
        { name: 'Positions', isNumber: true, cell: one => one.positions.size },
    ]}
/>
```

### BalanceStrip

What an account is worth, open and today, and its buying power.

<img src="components/balance.png" width="900" alt="BalanceStrip">

```tsx
;<BalanceStrip book={book} />
```

### Totals

What accounts are worth together, one sum for each currency. It says which account is missing in a sum.

<img src="components/totals.png" width="480" alt="Totals">

```tsx
;<Totals portfolio={portfolio} books={portfolio.of('live')} />
```

### PositionCard

What is held of one symbol, large, with its profit.

<img src="components/position-card.png" width="480" alt="PositionCard">

```tsx
;<PositionCard book={book} instrument={ticker} />
```

### AccountMenu

The accounts by live and paper, each with the logo of its broker. It has the keys of a `<select>`. With `chosen={null}` it adds one.

<img src="components/account-menu.png" width="480" alt="AccountMenu">

```tsx
;<AccountMenu accounts={accounts} chosen={account} onChoose={choose} />
```

### AccountLine, AccountName, AccountNames

One account and whether it is live or paper, one in a table, or several in the room of one.

<img src="components/accounts.png" width="480" alt="AccountLine, AccountName, AccountNames">

```tsx
<AccountLine account={account} />
<AccountName account={account} />
<AccountNames accounts={accounts} />
```

## Market

### ChartStage

The place of a `TradingChart`, with what is wrong when it cannot be shown. `useChartStatus` says how it stands. From `@traderspost/react/chart`.

<img src="components/chart.png" width="900" alt="ChartStage">

```tsx
;<ChartStage chart={chart} />
```

### ChartToolbar, ShortcutDialog

What a person can do with the chart: its type and scale, indicators, symbols to compare, replay, undo, a picture and full screen. It knows the keyboard
shortcuts too, which `?` lists in a `ShortcutDialog`. From `@traderspost/react/chart`.

<img src="components/chart-toolbar.png" width="720" alt="ChartToolbar">

```tsx
;<ChartStage
    chart={chart}
    toolbar={
        <ChartToolbar
            chart={chart}
            find={(text, one) => symbols.find(text, one)}
        />
    }
/>
```

### IndicatorDialog

Adds one of over 100 indicators, and hides or removes those on the chart. `ChartToolbar` opens it. From `@traderspost/react/chart`.

<img src="components/indicators.png" width="480" alt="IndicatorDialog">

```tsx
;<IndicatorDialog tools={chart.tools} onClose={close} />
```

### CompareDialog

Draws other symbols on the chart, all in percent. `ChartToolbar` opens it. From `@traderspost/react/chart`.

<img src="components/compare.png" width="480" alt="CompareDialog">

```tsx
;<CompareDialog
    tools={chart.tools}
    account={account}
    find={(text, one) => symbols.find(text, one)}
    onClose={close}
/>
```

### ReplayBar

Plays the past bar by bar. Your trades are not on the chart meanwhile, and nothing can be traded on it. `ChartStage` has it already. From
`@traderspost/react/chart`.

<img src="components/replay.png" width="900" alt="ReplayBar">

```tsx
;<ReplayBar replay={chart.tools.replay} />
```

### ChartGridView, GridSwitch

One, two or four charts of a `ChartGrid`, which move together. A click makes one the active one, and `GridSwitch` chooses how many there are. From
`@traderspost/react/chart`.

<img src="components/chart-grid.png" width="900" alt="ChartGridView">

```tsx
;<>
    <GridSwitch grid={grid} />
    <ChartGridView
        grid={grid}
        toolbar={active => <ChartToolbar chart={active} find={find} />}
    />
</>
```

### SymbolDialog

A symbol: its price, bid and ask, the range of the day and the year, and what you have of it. From `@traderspost/react/chart`.

<img src="components/symbol.png" width="480" alt="SymbolDialog">

```tsx
;<SymbolDialog
    details={new SymbolDetails(client, stream, market, ticker)}
    book={book}
    onOrder={openOrder}
    onClose={close}
/>
```

### SymbolPicker

The search of a symbol, with suggestions while typing. From `@traderspost/react`.

<img src="components/symbol-picker.png" width="480" alt="SymbolPicker">

```tsx
;<SymbolPicker
    account={account}
    symbol="AAPL"
    find={(text, one) => symbols.find(text, one)}
    onPick={choose}
/>
```

### ChainDialog

The option chain, live. A press on a bid or an ask gives the contract, the side and the price. From `@traderspost/react`.

<img src="components/option-chain.png" width="640" alt="ChainDialog">

```tsx
;<ChainDialog
    chain={new OptionChain(client, stream, account, ticker)}
    price={price}
    onPick={(contract, side, price) => {
        /* put it in the order form */
    }}
    onClose={close}
/>
```

### WatchlistPanel

The symbols somebody keeps an eye on, with the price of each and its change today. A click shows one, and the box adds one. The list is kept in the browser. From `@traderspost/react`.

<img src="components/watchlist.png" width="480" alt="WatchlistPanel">

```tsx
const watchlist = new Watchlist(client, stream)
watchlist.follow(account)
;<WatchlistPanel
    watchlist={watchlist}
    account={account}
    find={(text, one) => symbols.find(text, one)}
    chosen={ticker}
    onSymbol={showSymbol}
/>
```

## Alerts and sounds

From `@traderspost/react`. They work while the app is open in the browser, also in a tab behind others. No order is ever sent by them.

### AlertDialog

Sets a price alert, and lists those that wait. It tells once, when a trade is at the price or beyond it.

<img src="components/alert.png" width="480" alt="AlertDialog">

```tsx
const signals = new Signals()
const alerts = new PriceAlerts(stream, {
    onReached: reached => signals.tell(alertSignal(reached)),
})
alerts.follow(account)
;<AlertDialog
    alerts={alerts}
    instrument={ticker}
    price={chart.quote.price}
    onClose={close}
/>
```

### SignalToasts

What fills and which alert was reached, in the corner and with a sound. A fill goes away by itself, and an alert stays until somebody saw it.

<img src="components/signals.png" width="480" alt="SignalToasts">

```tsx
new FillWatch(book, (order, quantity, account) =>
    signals.tell(fillSignal(order, quantity, account)),
)
;<SignalToasts signals={signals} onSymbol={showSymbol} />
```

### SignalSettings

Turns the sound on or off, and notifications of the system for when the page is not in front. The browser asks the person before it allows those.
One of eight voices can say "Order filled" in place of the sound: the person hears each when they choose it.

<img src="components/signal-settings.png" width="480" alt="SignalSettings">

```tsx
;<SignalSettings signals={signals} />
```

## Results

How somebody traded, from TradersPost Analytics. All are from `@traderspost/react/analytics` and draw one `Results`, so a filter that is chosen in one
changes all of them.

### ResultFilters

Whose results, of when and of what. Each filter that is on can be taken off, also one that was chosen in a chart.

<img src="components/result-filters.png" width="900" alt="ResultFilters">

```tsx
;<ResultFilters results={results} accounts={accounts} />
```

### ResultTotals, QualityNote

What was made, large, with the numbers most people look at first. `QualityNote` says what is missing from them, and is empty when nothing is.

<img src="components/result-totals.png" width="900" alt="ResultTotals, QualityNote">

```tsx
<ResultTotals results={results} />
<QualityNote results={results} accounts={accounts} />
```

### PnlCurve

The profit adding up, day by day. The pointer or the arrow keys show a day, what it made, and how far it was below the highest.

<img src="components/pnl-curve.png" width="900" alt="PnlCurve">

```tsx
;<PnlCurve results={results} />
```

### PnlCalendar

A month with what each day and week made. A click on a day shows its trades in `ResultsTable`.

<img src="components/pnl-calendar.png" width="620" alt="PnlCalendar">

```tsx
;<PnlCalendar results={results} />
```

### BreakdownBars

What each symbol, strategy, account or asset class made. A click on one shows only its trades everywhere.

<img src="components/breakdown-bars.png" width="620" alt="BreakdownBars">

```tsx
;<BreakdownBars results={results} accounts={accounts} />
```

### HourBars

What was made by the hour at which trades were entered.

<img src="components/hour-bars.png" width="620" alt="HourBars">

```tsx
;<HourBars results={results} />
```

### MetricList

Every number: results, wins and losses, risk, and how it was traded.

<img src="components/metric-list.png" width="900" alt="MetricList">

```tsx
;<MetricList results={results} />
```

### ResultsTable, ResultDialog

The trades, a page at a time, and one of them with its entry and exit, costs and strategy.

<img src="components/results-table.png" width="900" alt="ResultsTable">
<img src="components/result-dialog.png" width="480" alt="ResultDialog">

```tsx
<ResultsTable results={results} accounts={accounts} onOpen={setTrade} />
<ResultDialog trade={trade} account={account} onClose={close} />
```

## Tests of a strategy

From `@traderspost/react/backtest`, for a `Backtest` of [`@traderspost/runner`](../packages/runner). What it made is in `test.results`, which all components of
[Results](#results) take. On a chart, `chart.overlay.showTested(test.result.trades)` draws the trades.

### StrategyFields

Which strategy is tried, and what can be changed in it. The test runs again at each change.

<img src="components/strategy-fields.png" width="480" alt="StrategyFields">

```tsx
;<StrategyFields test={test} strategies={[averages, breakout]} />
```

### TestFields

On which bars and days, with how much money, and what an order costs.

<img src="components/test-fields.png" width="480" alt="TestFields">

```tsx
;<TestFields test={test} />
```

### RuleFields

How exactly the test fills, what it costs to hold a position, and what the account may do whatever the strategy wants: one side only, a largest drawdown, a
loss a day, orders a day, hours.

<img src="components/rule-fields.png" width="480" alt="RuleFields">

```tsx
;<RuleFields test={test} />
```

### OtherSymbols

More symbols that the strategy trades at the same time, with the money of the same account.

<img src="components/other-symbols.png" width="480" alt="OtherSymbols">

```tsx
;<OtherSymbols
    test={test}
    account={account}
    find={(text, one) => symbols.find(text, one)}
/>
```

### PerformanceChart

What the account was worth against buying and holding, and how far it was below its highest. Its height is `--tp-plot-height`.

<img src="components/performance-chart.png" width="900" alt="PerformanceChart">

```tsx
;<PerformanceChart test={test} />
```

### MonthTable

What each month and each year made, in percent.

<img src="components/month-table.png" width="900" alt="MonthTable">

```tsx
;<MonthTable test={test} />
```

### MeasureTables

Everything there is to say about a test: the numbers of the account, and those of all trades, the long ones and the short ones.

<img src="components/measure-tables.png" width="900" alt="MeasureTables">

```tsx
;<MeasureTables test={test} />
```

### LuckChart

How differently the same trades could have come out, drawn again a thousand times.

<img src="components/luck-chart.png" width="900" alt="LuckChart">

```tsx
;<LuckChart test={test} />
```

### StudyPanel

Looks for better inputs, tries whether they hold on bars they were not found with, and looks for mistakes in the strategy. A `Study` belongs to one test.

<img src="components/study.png" width="900" alt="StudyPanel with the inputs it has tried">

```tsx
const study = new Study(test)
;<StudyPanel study={study} allows={({ fast, slow }) => fast < slow} />
```

### TestProgress, TestNotes

`TestProgress` says how far a test is, or why it did not work. `TestNotes` says that it is only a simulation, and what the numbers alone do not tell: show it wherever the result of a test is.

<img src="components/test-notes.png" width="900" alt="TestNotes under the result of a test">

```tsx
<TestProgress test={test} />
<ResultTotals results={test.results} />
<PnlCurve results={test.results} />
<TestNotes test={test} />
```

## The page

From `@traderspost/react`. `startApp` puts these together: it asks to sign in, waits for the accounts, and says what went wrong.

### SignInPage

The page that asks to sign in, with your words and your logo. `useSignIn` is for a page of your own, and `BrokerArc` is the curve of brokers by itself.

<img src="components/sign-in.png" width="720" alt="SignInPage">

```tsx
;<SignInPage
    title="Your words here."
    lead="What your app does, in a sentence or two."
    help="What it can do with the accounts, and what it cannot."
    reason={reason}
    onSignIn={() => signIn.start(LOOK_SCOPES)}
/>
```

### WaitingPage

The page before the accounts are read, or with why they could not be.

<img src="components/waiting.png" width="720" alt="WaitingPage">

```tsx
;<WaitingPage why={why} onSignOut={signOut} />
```

### TopBar, StatusLight

The top of a page: the logo, what you put in it, whether it is live, and the way out. `StatusLight` is the light by itself.

<img src="components/top-bar.png" width="900" alt="TopBar, StatusLight">

```tsx
;<TopBar status="Live" kind="live" onSignOut={signOut}>
    …
</TopBar>
```

### Logo, BrokerLogo

The logo of TradersPost, and that of a broker by its name. They are trademarks: give your app a logo of its own.

<img src="components/logos.png" width="480" alt="Logo, BrokerLogo">

```tsx
<Logo />
<BrokerLogo name="Tradovate" />
```

### Theme, ThemeSwitch

Dark, light, or as the device is. `Theme` sets `data-theme` on the page, and `theme.css` of `@traderspost/ui` has the colors of both. A chart is told by `setLight`.

<img src="components/theme.png" width="480" alt="Theme, ThemeSwitch">

```tsx
const theme = new Theme({ start: 'system' })
const colorChart = () => chart.setLight(theme.isLight)
theme.onChange(colorChart)
colorChart()
;<ThemeSwitch theme={theme} />
```

<img src="components/light.png" width="820" alt="Components in the light theme">

### SettingsButton

Opens a dialog with the theme, the sounds and notifications, and settings of your own as its children.

<img src="components/settings.png" width="480" alt="SettingsButton">

```tsx
;<SettingsButton theme={theme} signals={signals} />
```

## Buttons, fields and dialogs

From `@traderspost/react`.

### Button, CloseButton, InfoButton

Buttons that look alike.

<img src="components/buttons.png" width="900" alt="Button, CloseButton, InfoButton">

```tsx
<Button look="main">Main</Button> {/* or plain, danger, buy, sell, link */}
<InfoButton label="AAPL" onClick={openSymbol} />
<CloseButton label="Close" onClick={close} />
```

### NumberField, SelectField, Check

The fields of a form.

<img src="components/fields.png" width="480" alt="NumberField, SelectField, Check">

```tsx
<NumberField label="Quantity" placeholder="Optional" />
<SelectField label="Duration" options={[['day', 'Day'], ['gtc', 'Until canceled']]} />
<Check label="Extended hours" />
```

### Segments, SideChoice

One of a few, and buy or sell.

<img src="components/choices.png" width="480" alt="Segments, SideChoice">

```tsx
<Segments
    label="Timeframe"
    name="timeframe"
    value={timeframe}
    options={[['1', '1m'], ['5', '5m']]}
    onChoose={setTimeframe}
/>
<SideChoice value={side} options={[['buy', 'Buy'], ['sell', 'Sell']]} onChoose={setSide} />
```

### Dialog, OrderHead, Figures, Details

A dialog of your own. It closes with Escape and gives the focus back. `DialogTitle` comes from `@traderspost/ui/dialog`.

<img src="components/dialog.png" width="480" alt="Dialog, OrderHead, Figures, Details">

```tsx
;<Dialog isLight onClose={close}>
    <DialogTitle>
        <OrderHead one={order} />
    </DialogTitle>
    <Figures figures={[{ name: 'Profit', value: '+$128.40', way: 'up' }]} />
    <Details
        details={[{ name: 'Limit price', before: '$180.00', value: '$182.50' }]}
    />
</Dialog>
```

### Profit, Status, SideBadge, Pending

An amount in its color, how an order stands, its side, and the place of a number that is on its way.

<img src="components/small.png" width="480" alt="Profit, Status, SideBadge, Pending">

```tsx
<Profit amount={128.4} />
<Status order={order} />
<SideBadge side="buy" />
<Pending width="8ch" />
```

## General components

[`@traderspost/ui`](../packages/ui) has what is not about trading: `card`, `tabs`, `sidebar`, `sheet`, `dropdown-menu`, `tooltip`, `accordion`, `switch`, `calendar`, `empty` and about
fifty more. They are those of [shadcn/ui](https://ui.shadcn.com/docs/components), ready to use and in the same colors. The components above are built on them.

<img src="components/general.png" width="900" alt="A card with tabs, fields, badges, a menu, questions that unfold and an empty list">

```tsx
import { Card, CardContent, CardHeader, CardTitle } from '@traderspost/ui/card'

const Holdings = () => (
    <Card>
        <CardHeader>
            <CardTitle>Positions</CardTitle>
        </CardHeader>
        <CardContent>
            <PositionsTable book={book} />
        </CardContent>
    </Card>
)
```

---

The pictures come from `npm run screenshots`. Run it again when a component looks different, and add a new one to
[`examples/components`](../examples/components), to `scripts/screenshots.ts` and here.
