# TradersPost App Kit

**Building blocks for your own trading app, made for you and your AI coding agent.**

Tell an agent such as [Claude Code](https://claude.com/claude-code), [Codex](https://openai.com/codex) or [Cursor](https://cursor.com) what your app
should do, and it puts these open source packages together. They do the parts that are hard to get right, such as live positions, profit, balances,
order forms and a chart with your trades on it, for any broker [TradersPost](https://traderspost.io) supports. You decide what it does and how it looks.

[![CI](https://github.com/TradersPost/traderspost-app-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/TradersPost/traderspost-app-kit/actions/workflows/ci.yml)

## Start your own app

One command makes a small app that works: a chart with your trades on it, an order form, and live positions and orders. You need
[Node](https://nodejs.org) 24 or newer, and no account, as it runs on invented ones:

```bash
npx https://github.com/TradersPost/traderspost-app-kit/releases/download/v0.27.0/create-app.tgz my-app
cd my-app
npm install
npm run demo
```

Then open the folder in your agent, and say what you want:

```text
Read AGENTS.md and docs/app-kit.md first. I want to turn this into my own app:
<what it should do, and for whom>.

Ask me what you need to know, and show me a short plan before you change anything.
Try it out with the invented accounts of `npm run demo`, never with a live account.
When it works, run `npm run check` and `npm run test:e2e`, and show me how it looks.
```

The app has a [guide for agents](packages/create-app/template/docs/app-kit.md) in it: which part to use for what, how to try a change, and what must
never break, such as sending an order twice.

**Or start from an app of TradersPost,** when one is close to what you want. Each is a whole app, and the same prompt works with its `README.md` and `AGENTS.md`:

| Start from                                                            | When you want                                                            |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| [Chart](https://github.com/TradersPost/traderspost-chart-app)         | A chart with your trades on it, an order form and option chains          |
| [Portfolio](https://github.com/TradersPost/traderspost-portfolio-app) | All accounts on one page. It only looks, and cannot trade                |
| [Analytics](https://github.com/TradersPost/traderspost-analytics-app) | How you trade: results, a calendar and every trade. It cannot trade      |
| [Backtest](https://github.com/TradersPost/traderspost-backtest-app)   | Your own strategy on past market data, with every trade. It cannot trade |
| [Scalping](https://github.com/TradersPost/traderspost-scalping-app)   | Large buttons that trade at one tap                                      |
| [Copier](https://github.com/TradersPost/traderspost-copier-app)       | The same trades in several accounts of your own                          |
| [Phone](https://github.com/TradersPost/traderspost-react-native-app)  | Chart and Portfolio as one app for iPhone, Android and the Mac           |

**You have an app already?** Add only the guide to it, and let your agent do the rest:

```bash
npx https://github.com/TradersPost/traderspost-app-kit/releases/download/v0.27.0/create-app.tgz --guide
```

```text
Read docs/app-kit.md. Add live positions and an order form for my TradersPost accounts to this app.
Build and test against `@traderspost/mock`, never against a live account.
```

## The packages

| Package                                              | What it does                                                                                              |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| [`@traderspost/accounts`](packages/accounts)         | Keeps the positions, orders, profit and balances of one or all accounts, live                             |
| [`@traderspost/chart`](packages/chart)               | A live chart that shows them, with orders that can be dragged                                             |
| [`@traderspost/analytics`](packages/analytics)       | How somebody traded: metrics, the line of the profit, a calendar and every trade                          |
| [`@traderspost/engine`](packages/engine)             | Runs a strategy on past bars or new ones, with simulated orders and fills                                 |
| [`@traderspost/runner`](packages/runner)             | Tries a strategy on past bars, and runs it on live ones with signals to TradersPost                       |
| [`@traderspost/orders`](packages/orders)             | The rules of an order form, orders that are sent once, one-tap trading, a copier                          |
| [`@traderspost/ui`](packages/ui)                     | The general components, such as cards, tabs, menus and a sidebar: shadcn/ui, in the colors of TradersPost |
| [`@traderspost/react`](packages/react)               | The components for React: order form, option chain, tables, dialogs, sign-in page                         |
| [`@traderspost/react-native`](packages/react-native) | The components for apps on iPhone, Android and the Mac: menu, sheets, order form, chart                   |
| [`@traderspost/sign-in`](packages/sign-in)           | "Sign in to TradersPost" for a page or a program, and a gate for paper accounts only                      |
| [`@traderspost/vite`](packages/vite)                 | The build of a page that has tokens in it: a content security policy and more                             |
| [`@traderspost/mock`](packages/mock)                 | A pretend TradersPost API with invented accounts, to build against and to test                            |
| [`@traderspost/create-app`](packages/create-app)     | The command that makes an app to start from, with the guide for agents                                    |

They build on the [TradersPost TypeScript SDK](https://github.com/TradersPost/traderspost-typescript-sdk), which calls the API. Only `ui`, `react`
and `react-native` need React, and only `vite` needs Vite.

**More indicators for the chart:** [`@traderspost/indicators`](https://github.com/TradersPost/traderspost-indicators) has the expected move from the VIX or the VXN,
the VIX term structure and In Play. It is a package of its own that works without this kit too, on any Vela chart or in Node.

## The components

`@traderspost/react` has what most trading apps need, ready to use and in your colors. **[See all of them, with pictures and code](docs/components.md).**
They are built on [`@traderspost/ui`](packages/ui), which has the general parts of a page from [shadcn/ui](https://ui.shadcn.com).

| Order form                                                                                                       | Option chain                                                                                                              |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| <img src="docs/components/order-form.png" alt="An order form with buy and sell, the order type, size and exits"> | <img src="docs/components/option-chain.png" alt="An option chain with the bid and ask of calls and puts for each strike"> |

| One-tap buttons                                                                                   | A yes before anything is sent                                                                   |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| <img src="docs/components/tap-buttons.png" alt="Large buttons to buy, sell, reverse and flatten"> | <img src="docs/components/review.png" alt="A dialog that asks before all positions are closed"> |

- **Orders:** `OrderForm`, `ReviewDialog`, `TapButtons`, `TapSwitch`, `FlattenDialog`, `OrderDialog`, `OrderEditor`, `ActionMenu`
- **Positions and accounts:** `PositionsTable`, `OpenOrdersTable`, `PastOrdersTable`, `Table`, `BalanceStrip`, `Totals`, `PositionCard`, `AccountMenu`, `AccountLine`, `AccountName`, `AccountNames`
- **Market:** `ChartStage`, `ChartToolbar`, `IndicatorDialog`, `CompareDialog`, `ReplayBar`, `ShortcutDialog`, `ChartGridView`, `GridSwitch`, `SymbolDialog`, `SymbolPicker`, `ChainDialog`, `WatchlistPanel`
- **Alerts and sounds:** `AlertDialog`, `SignalToasts`, `SignalSettings`
- **Results:** `ResultFilters`, `ResultTotals`, `QualityNote`, `PnlCurve`, `PnlCalendar`, `BreakdownBars`, `HourBars`, `MetricList`, `ResultsTable`, `ResultDialog`
- **Tests of a strategy:** `StrategyFields`, `TestFields`, `RuleFields`, `OtherSymbols`, `TestProgress`, `TestNotes`, `PerformanceChart`, `MeasureTables`, `MonthTable`, `LuckChart`, `StudyPanel`
- **The page:** `SignInPage`, `WaitingPage`, `TopBar`, `StatusLight`, `BrokerArc`, `Logo`, `BrokerLogo`, `Theme`, `ThemeSwitch`, `SettingsButton`
- **For iPhone, Android and the Mac:** [`@traderspost/react-native`](packages/react-native/README.md#the-components) has the same parts for phones
- **Buttons, fields and dialogs:** `Button`, `CloseButton`, `InfoButton`, `NumberField`, `SelectField`, `Check`, `Segments`, `SideChoice`, `Dialog`, `OrderHead`, `SideBadge`, `Figures`, `Details`, `Profit`, `Status`, `Pending`

> **Not trading advice.** The kit shows accounts and tells your app what a person wants to do. An order is only sent after your
> app showed it and the person said yes, or by a tap or a copy when the person turned that on. What your app does with that is up to you: test it with the mock and a paper account first.

## Components

The folder [`components`](components) has 30 of these parts as small pieces that stand alone: balance, positions, a chart, all accounts, a calendar of your
results, a backtest in parts, an order form, one-tap trading and more. Each is a few lines and says in `needs` what it gets. Those with `orders` or
`sdk` can place orders. They are on the list of the
[community](https://github.com/TradersPost/community), where you can also share your own.

![Nine components with demo data: balance, positions, orders, quotes, all accounts and a chart](docs/components.png)

![Four components that trade: an order form, one-tap trading, closing and canceling, and the option chain](docs/components-trading.png)

## Try it

You need [Node](https://nodejs.org) 24 or newer, and no account:

```bash
git clone https://github.com/TradersPost/traderspost-app-kit.git
cd traderspost-app-kit
npm ci
npm run example:portfolio   # all accounts live in the terminal
npm run example:order       # an order sized by its risk, previewed and confirmed
npm run example:chart       # a live chart in the browser
npm run example:components  # the React components on one page
npm run example:sign-in     # a page that people sign in to
```

## The idea in a few lines

```ts
import { AccountBook, openAccounts } from '@traderspost/accounts'
import { TradingChart } from '@traderspost/chart'
import { createClient, Scope } from '@traderspost/sdk'
import { SignIn } from '@traderspost/sign-in'

const signIn = new SignIn({ appName: 'My trading app' })
await signIn.resume()
if (!signIn.isSignedIn) {
    // In your app: when the person presses your button.
    await signIn.start([Scope.ReadAccount, Scope.ReadTrading])
}

const client = createClient(signIn.clientOptions)
const { stream, accounts } = await openAccounts(client, signIn.scopes)

// The account, live: positions, orders, profit and balance.
const book = new AccountBook(client, stream)

// The chart, with the trades of that account on it.
const chart = new TradingChart({
    client,
    stream,
    book,
    account: accounts[0],
    ticker: { symbol: 'AAPL', assetClass: 'us_equity', about: 'Apple' },
})
chart.mount(document.querySelector('#chart'))

book.onChange(() => drawYourOwnList(book.positions, book.balance.now))
```

What changes is a `Store`: it has the values, and `onChange(listener)` tells of each change and gives how to stop. That fits React's
`useSyncExternalStore`, Vue, Svelte and plain JavaScript.

## Good to know

- **What people set up is remembered in their browser, or on your server.** Watchlists, alerts, drawings and indicators go through one small interface that you
  can replace: see [Keep it on your server](packages/accounts/README.md#keep-it-on-your-server).
- **Prices are those of the last trade,** as in TradersPost itself. A position in something that did not trade keeps the value its broker gave.
- **Nothing is polled** that the API streams. Positions and orders are read once, and then the stream tells of changes. Only when a broker has
  candles and no stream of them, the newest are read every 5 seconds.
- **Versions start with 0.** Until 1.0 a new minor version can change how something is used. Its changelog says what to do.
- **The public API is not open to everyone yet.** Until it is, use the mock. The [documentation](https://docs.traderspost.io) has the news.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), and [SECURITY.md](SECURITY.md) for security problems.

## License

[Apache 2.0](LICENSE). The chart is drawn by [Vela](https://velacharts.dev) of LuxAlgo, which asks for its mark to stay on every chart: see
[NOTICE](NOTICE).
