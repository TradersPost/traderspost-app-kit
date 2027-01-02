# Building with the TradersPost App Kit

For AI coding agents. It says which part to use for what, how to try a change, and what must never break in an app that trades. The people who use
such an app can lose real money by a mistake in it.

## Start here

1. **Look for a part before you write one.** The tables below have them. What the kit does is tried at real brokers: do not write it again.
2. **Read the README of a package before you use it:** `node_modules/@traderspost/<name>/README.md`. The types are in its `src/`. Never guess an option.
3. **Take a general part from `@traderspost/ui`,** and one that knows accounts, orders or prices from `@traderspost/react`. See [The page](#the-page).
4. **See the components with pictures and code:** https://github.com/TradersPost/traderspost-app-kit/blob/main/docs/components.md
5. **For a larger example, look at an app of TradersPost:** [chart](https://github.com/TradersPost/traderspost-chart-app),
   [portfolio](https://github.com/TradersPost/traderspost-portfolio-app), [one-tap buttons](https://github.com/TradersPost/traderspost-scalping-app),
   [copier](https://github.com/TradersPost/traderspost-copier-app).

## Which part for what

| To do this                                               | Use                                                                                                                                     | From                                         |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Sign in                                                  | `SignIn` with `LOOK_SCOPES`, or `tradeScopes(isLive)` to trade                                                                          | `@traderspost/sign-in`                       |
| Sign in from a script or a bot                           | `ProgramSignIn`                                                                                                                         | `@traderspost/sign-in/node`                  |
| Let a bot trade only in paper accounts                   | `PaperGate`                                                                                                                             | `@traderspost/sign-in/node`                  |
| Start the app                                            | `startApp` with a `SignInPage`                                                                                                          | `@traderspost/react`                         |
| Read the accounts and open the live stream               | `openAccounts(client, signIn.scopes)`                                                                                                   | `@traderspost/accounts`                      |
| Follow one account: positions, orders, profit, balance   | `AccountBook`                                                                                                                           | `@traderspost/accounts`                      |
| Follow all accounts, and add them up                     | `Portfolio`, with `Totals` to draw it                                                                                                   | `@traderspost/accounts`                      |
| Show positions and orders                                | `PositionsTable`, `OpenOrdersTable`, `PastOrdersTable`, `PositionCard`, `BalanceStrip`                                                  | `@traderspost/react`                         |
| Lay out the page, and anything that is not about trading | `card`, `tabs`, `sidebar`, `sheet`, `tooltip`, `calendar` and about fifty more: see [The page](#the-page)                               | `@traderspost/ui`                            |
| Show a list of your own                                  | `Table`                                                                                                                                 | `@traderspost/react`                         |
| Switch between lists or views                            | `Segments`                                                                                                                              | `@traderspost/react`                         |
| Choose an account or a symbol                            | `AccountMenu`, `SymbolPicker` with a `SymbolSearch`                                                                                     | `@traderspost/react`                         |
| Show a chart with the trades on it                       | `TradingChart`, drawn by `ChartStage`                                                                                                   | `@traderspost/chart`                         |
| Indicators, chart types, comparing, replay, drawings     | `chart.tools`, drawn by `ChartToolbar` in the `toolbar` of `ChartStage`                                                                 | `@traderspost/react`                         |
| An indicator of your own, for the chart and for tests    | `defineIndicator` of `@traderspost/engine`, then `addIndicators` of `@traderspost/chart`                                                |
| Several charts side by side                              | `ChartGrid`, drawn by `ChartGridView` with a `GridSwitch`                                                                               | `@traderspost/chart`                         |
| Remember something for the person                        | `readStored`, `writeStored` and `onStored`, never the storage of the browser itself                                                     | `@traderspost/accounts`                      |
| Keep what is remembered on a server                      | `setStorage(await openServerStorage({ load, save }))` before the page is drawn                                                          | `@traderspost/accounts`                      |
| Let an order be dragged on the chart                     | `chart.overlay.connect({ … })`                                                                                                          | `@traderspost/chart`                         |
| Show the details of a symbol                             | `SymbolDetails` in a `SymbolDialog`                                                                                                     | `@traderspost/chart`                         |
| Pick an option                                           | `OptionChain` in a `ChainDialog`                                                                                                        | `@traderspost/accounts`                      |
| Follow prices without a chart                            | `stream.quotes(account.id, symbols, quote => …)`, with `priceIn(quote)`. For several accounts, a `SharedQuotes` in front of the stream  | `@traderspost/accounts`                      |
| Keep an eye on symbols                                   | `Watchlist` in a `WatchlistPanel`                                                                                                       | `@traderspost/accounts`                      |
| Tell when a price is reached or an order fills           | `PriceAlerts` with an `AlertDialog`, and a `FillWatch`. Both tell `Signals`, drawn by `SignalToasts`, with a sound                      | `@traderspost/accounts`                      |
| A light theme                                            | `Theme` with a `ThemeSwitch`, and `chart.setLight(isLight)`                                                                             | `@traderspost/react`                         |
| Show how somebody traded                                 | `Results` in `ResultTotals`, `PnlCurve`, `PnlCalendar`, `BreakdownBars` and `ResultsTable`. The sign-in needs `Scope.ReadAnalytics` too | `@traderspost/analytics`                     |
| An order form                                            | `Ticket` in an `OrderForm`                                                                                                              | `@traderspost/orders`                        |
| Send, change or cancel an order, close a position        | `Trader` with a `ReviewDialog`                                                                                                          | `@traderspost/orders`                        |
| Close half, reverse, stop loss to breakeven              | `PositionActions` with `positionMenu` in an `ActionMenu`                                                                                | `@traderspost/orders`                        |
| Trade at one tap                                         | `QuickTrader` with `TapSwitch` and `TapButtons`                                                                                         | `@traderspost/orders`                        |
| Close everything in an account                           | `getOut` after a yes in a `FlattenDialog`                                                                                               | `@traderspost/orders`                        |
| The same trades in other accounts of the same person     | `Copier`                                                                                                                                | `@traderspost/orders`                        |
| Know what a broker takes                                 | `Capabilities`                                                                                                                          | `@traderspost/accounts`                      |
| Invented accounts to build and test on                   | `startMock`                                                                                                                             | `@traderspost/mock`                          |
| Run a strategy on live bars and send its trades          | `Forward`, or `npx traderspost-run` on a server. It sends signals to a strategy at TradersPost, never orders                            | `@traderspost/runner`                        |
| Show a test, with fields to change it                    | `Backtest`, with `StrategyFields`, `TestFields` and `TestNotes`, and `test.results` in the components for results                       | `@traderspost/runner`                        |
| Keep bars for the next time, and search on all cores     | `store` and `workers` of `Backtest`, as `new PageBars(userId)` and `new Workers(…)`. Call `store.clear()` at sign-out                   | `@traderspost/runner`, `@traderspost/engine` |
| Test a trading idea on past bars                         | `defineStrategy` and `backtest`                                                                                                         | `@traderspost/engine`                        |
| Anything else of the API                                 | `client`, made with `createClient`                                                                                                      | `@traderspost/sdk`                           |

The components for orders are in `@traderspost/react/orders`, those for results in `@traderspost/react/analytics`, those for a test in `@traderspost/react/backtest`, and those for a chart, as `ChartStage`, `ChartToolbar` and `SymbolDialog`, in `@traderspost/react/chart`.

## The page

`@traderspost/ui` is [shadcn/ui](https://ui.shadcn.com/docs/components) for Base UI, ready to use. Each component has an import of its own, and no Tailwind is needed:

```tsx
import { Card, CardContent, CardHeader, CardTitle } from '@traderspost/ui/card'
```

- **Is it about accounts, orders, prices or results?** Take it from `@traderspost/react`, which is built on these: `OrderForm`, `PositionsTable`,
  `AccountMenu`, `SymbolPicker`. Never make one from general parts: those do not know what a broker takes, and ask nobody before they send.
- **Everything else** is general: cards, tabs, a sidebar for several pages, a sheet on a phone, menus, tooltips, switches, a calendar, an empty state. Do not
  write your own, and do not copy one into `src`.
- **Where both have one,** `Button`, `Dialog`, `SelectField`, `NumberField`, `Check` and `Table` of `@traderspost/react` are the shorter way: they have the buy
  and sell colors, the sizes for a finger, and cards in place of a table on a phone. They look the same beside each other.
- **Import both styles once:** `@traderspost/ui/theme.css`, then `@traderspost/react/styles.css`, which has the looks of both.
- **Colors** are the variables of shadcn/ui: `--background`, `--foreground`, `--card`, `--primary`, `--muted-foreground`, `--border`, `--radius`, and for trading
  `--up`, `--down`, `--buy`, `--sell`, `--wait` and `--link`. Set them on `:root` after the theme, and use them in your own CSS. Never write a color twice.
  Green and red are for money only.
- **A box of your own with a color** sets `--surface` to it, or the cells of a table in it that stay while it scrolls have the color of the page.

## Another component library

There is no setting for it: the person asks, and you add it.

- **The base stays.** Use the other library, such as Tremor, beside it and only for what was asked. When `@traderspost/ui` has the same part, take that one,
  unless the person wants it replaced.
- **Look before you add it:** its license, when its last version came out, and whether it takes the React of this app. Tell the person when it is no longer
  maintained or needs an older React, and name another one. Never install with `--force`.
- **Add it as it says:** its package, or its source into `src/components`. What comes from a registry of shadcn/ui, or is written for Tailwind, needs
  `tailwindcss` with `@tailwindcss/vite`, a `components.json`, the alias `@/*` in `tsconfig.json` and `vite.config.ts`, `"module": "esnext"` with
  `"moduleResolution": "bundler"`, and a `src/lib/utils.ts` with `export { cn } from 'cn'`.
- **One look:** start `styles.css` with `@layer theme, base, components, utilities;` and put the styles of the library into `layer(components)`. Then set its color
  variables to ours, as in `--color-primary: var(--primary)`, and replace colors written in its code. Its dark look has to follow `data-theme` on `<html>`,
  not the device. Look at it in dark and light.
- **Anything with accounts, orders and prices** stays with `@traderspost/react`, always.
- **As the whole base?** Do it when the person wants that, and say what it costs: two kinds of buttons and dialogs, as the trading components keep theirs,
  and more to load.

## How it fits together

- What changes is a `Store`. `useStore(store)` draws a component again when it does, and `useStore(store, 100)` at most every 100 ms.
- Make the client, the books and the trader once, outside of React. Components get them as props.
- An `AccountBook` follows one account. To look at another, call `book.follow(account)`, or `chart.choose({ account })` when it has a chart.
- Ask for the prices of all symbols in one call, as a plan allows only so many subscriptions. The last quote of each comes first. `priceIn` is null when
  nothing was traded: keep the price you had.
- Try the `feeds` of an account in their order for bars. TradersPost has its own only of `OWN_CLASSES`, so a future at a broker without market data has a
  live price and no bars.
- Watchlists, alerts, the theme, indicators and drawings are remembered in the browser. All of it goes through one place, so one `setStorage`
  moves it to a server. The tokens of the sign-in are not part of it, and never go there.
- A chart that replays shows the past: trade at `chart.quote`, which stays the price of now.
- The expected move from the VIX or the VXN, the VIX term structure and In Play are in `@traderspost/indicators`, a package of its own. Install and
  add it as [its README](https://github.com/TradersPost/traderspost-indicators#in-a-traderspost-app) says, and do not write them again.
- Pine scripts need an engine under the AGPL, which binds the whole app to that license. Ask the person before you add it.
- Words are in the `/text` of a package, as in `@traderspost/orders/text`. Use those before you write your own.
- Your styles win over those of the kit, with a class or without.
- Without React, use the same classes and draw what they have. Only `@traderspost/react` needs React.

## Never break these

1. **Never sign in to a real account, and never send an order to one, to try something.** Use the mock. Trying it on a paper account, and any use of
   real money, is for the person.
2. **Nothing is sent without a yes.** Send with `Trader` and its `ReviewDialog`. The exceptions are `QuickTrader`, `Copier` and `getOut`, and only after
   the person turned them on or said yes, never at the start or after a reload.
3. **Never send an order again by yourself.** No retry, and no second call when there was no answer: the broker may have it. Tell the person to look at
   their orders. The kit does this already.
4. **Do not call `client.orders.create` and the like yourself.** That goes around 2 and 3.
5. **Ask for real money only when the person chose it:** `tradeScopes(true)` after they ticked something that says so.
6. **Only the accounts of the person who is signed in.** Never trade for somebody else, and never copy trades between people. TradersPost does not
   allow it.
7. **No polling.** Positions, orders, balances and prices are read once, and then the stream tells of changes.
8. **Never show a number that is not known as zero.** `null` means that it is on its way or unknown: use `Pending`, or say so. Never add up real money
   and paper, or two currencies.
9. **No secret in the page.** What is named `VITE_…` can be read by anyone. The sign-in needs no secret. Do not read, store or log the tokens.
10. **No script from another site,** and no wider content security policy than needed: any script in the page can read the tokens.
11. **No rules for one broker.** Ask `Capabilities` what it takes, so that the app works with all of them.
12. **Keep the Vela mark on the chart** and the `NOTICE` file. Its license asks for both.

## Try a change

- **Look at it on the mock.** `startMock({ accounts: [...] })` takes the accounts, positions and cash you need. Its prices move and its orders fill, and
  the page of its sign-in only asks "Allow". Look at the page after a change, also as narrow as a phone.
- **Try what goes wrong too.** The mock has a scenario for each: `startMock({ scenario: 'everything' })` has an account of every kind and orders in every
  state, and `new-person`, `no-broker`, `connection-lost`, `market-closed`, `slow-api`, `api-errors`, `stream-drops`, `sign-in-expired` and `read-only`
  show what a person sees when something is missing. `SCENARIOS` lists them all. `mock.play(name)`, or `PUT /mock/scenario` with `{ "name": … }` at the
  address of the mock, goes to another one while the app runs.
- **A change of what the app does needs a test.** For anything that sends an order, test that nothing is sent before the yes.
- **The mock is no broker.** It fills at once and at the price it shows. Before real money is used, the person should have the code that sends orders
  reviewed, and try the app on a paper account.

## When something is missing or wrong

- **In the kit:** open an issue at https://github.com/TradersPost/traderspost-app-kit/issues. Do not change `node_modules`.
- **In the API:** see https://docs.traderspost.io. When it does not have something, say so to the person. Do not invent an endpoint.

## Install the packages

They come from a [release on GitHub](https://github.com/TradersPost/traderspost-app-kit/releases/latest) until they are on npm. Its text has the command.
npm 12 takes such links only with `allow-remote=root` in the `.npmrc` of the project.
