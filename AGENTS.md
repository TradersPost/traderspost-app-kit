# Rules for working on this kit

For AI coding tools and for people. Apps with real money are built on these packages, so read "Never break these" first.

## What it is

An npm workspace of TypeScript packages for trading apps on TradersPost. Each is published to npm by itself, with a version of its own.

| Folder                   | What is in it                                                                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/accounts/`     | Live positions, orders, profit and balances. Needs only the SDK                                                                                        |
| `packages/analytics/`    | The results of TradersPost Analytics. Needs `accounts`                                                                                                 |
| `packages/engine/`       | Runs a strategy on bars, with simulated orders. Needs nothing, not even the SDK                                                                        |
| `packages/runner/`       | Tries a strategy of `engine` on past bars, and runs it on live ones with signals to TradersPost. Needs `accounts`, `analytics`, `engine`               |
| `packages/chart/`        | The chart and the trades on it. Needs `accounts` and Vela                                                                                              |
| `packages/orders/`       | The rules of an order form, and orders that are confirmed and sent once. Needs `accounts`                                                              |
| `packages/ui/`           | The general components of an app: shadcn/ui as its command line writes it, in the colors of TradersPost. Needs none of the others                      |
| `packages/react/`        | The parts most apps need, for React, built on `ui`. Needs `accounts`, and `orders`, `chart` or `analytics` only for the parts in the file of that name |
| `packages/react-native/` | The same for apps on iPhone, Android and the Mac, with Expo. Each part in the `exports` needs only its own packages                                    |
| `packages/sign-in/`      | The sign-in of a page in the browser, and in `src/node.ts` that of a program and the gate for paper accounts. Needs only the SDK                       |
| `packages/vite/`         | A Vite plugin: the content security policy and the address of an app. Needs none of the others                                                         |
| `packages/mock/`         | A pretend API. Needs none of the others                                                                                                                |
| `packages/create-app/`   | The command that makes an app, the app itself in `template/`, and in there `docs/app-kit.md`, the guide for the agents of customers                    |
| `examples/`              | The smallest use of each, on the mock                                                                                                                  |
| `e2e/`                   | Browser tests of the chart and the sign-in (Playwright). Unit tests are in the `test/` of each package                                                 |

## Commands

| Command                 | What it does                                                                                                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`         | Lint, types, unit tests, and an install of the packed packages. Has to pass before a change is done                                                                       |
| `npm run bench`         | How long a test of a strategy takes, on made-up bars of 20 years. `packages/engine/test/reference.test.ts` says whether it still gives the same                           |
| `npm run bench:live`    | How long it takes from a price to the signal that leaves, on a server of this computer                                                                                    |
| `npm run test:e2e`      | The chart and the sign-in in a browser                                                                                                                                    |
| `npm run test:packed`   | Installs the packages in an empty project as a customer gets them                                                                                                         |
| `npm run test:starter`  | Makes an app with `create-app` from the packages as they are here, and runs its checks. With `-- --browser` its browser tests too                                         |
| `npm run example:chart` | Runs the chart on the mock. `example:components` (every React component) and `example:sign-in` are pages too, `example:portfolio` and `example:order` run in the terminal |
| `npm run update:ui`     | Takes the components of `packages/ui` from shadcn/ui again                                                                                                                |
| `npm run format`        | Formats the code                                                                                                                                                          |
| `npm run changeset`     | Writes down what a change means for users. Every change of a package needs one                                                                                            |

A package uses the built files of another one: `npm run build` first when you run a tool by itself.

## Never break these

1. **Only `orders` sends anything to a broker,** in one of three ways. `src/trader.ts` goes through `src/confirmation.ts`: the broker is asked what would
   happen, the person sees it and says yes, and it is sent once. `src/quick.ts` sends at a tap, and only while the person has turned it on, for one
   symbol in one account up to a size. It is off at the start and never turns itself on. `src/copier.ts` sends in the other
   accounts of the person when something happens in the one they chose, and only while they have it on. `src/get-out.ts` closes a whole account when
   they say so. Nothing else calls the broker to change something. `src/forward.ts` of `runner` sends
   no order, but signals to a strategy at TradersPost, which has its own settings and approvals. It is refused real money unless the app allows it,
   writes a signal down before it sends it, and what is late never opens anything. `chart` tells the app what the person did, and `accounts`
   only reads.
2. **Copying is only between the accounts of one person.** All of them come from one sign-in. Nothing acts in the account of somebody else, takes a
   second token, or sends a trade to another person: TradersPost does not allow that, and neither does this kit.
   In the copier, what gets out in the source never opens anything in another account, and a copy that got no answer is never sent again.
3. **What can have reached a broker is never sent again by itself.** `mayHaveBeenSent` says when that is.
4. **No polling** of orders, positions, balances or prices. They are read once, then the stream tells of changes.
5. **A price is that of the last trade.** Not the middle, the bid or the ask.
6. **The SDK client comes from the app.** No package makes one or reads the environment. Only `sign-in` keeps tokens, and only in the tab.
   `AppSignIn` of `react-native` is the exception: it makes the client of an app, and has the tokens in the keychain of the phone. The web view of its chart never gets one.
   `ProgramSignIn` of `sign-in/node` is the other: it has them in the keychain of the Mac, or where the program says.
7. **A refresh token is sent once.** `sign-in` removes it from the tab before it sends it. Sending one twice ends the whole sign-in. No token is ever
   written to the console, not even in an error.
8. **`PaperGate` refuses what it does not know.** Only an account that TradersPost says is paper gets an order. A new endpoint stays refused until it is
   known that nothing in it can touch real money, and nothing that lets a program trade past the gate is given out.
9. **Keep the Vela mark on the chart** and the `NOTICE` files. Its license asks for both.

## Results of a test

- Nothing of a test may look like money that was made. `SIMULATED_TEXT` of `runner` belongs to every result a person sees, and `TestNotes` has it.
- A test is for the person who ran it. No component publishes one, ranks it or compares people by it.

## Between the packages

- A package uses only what the `index.ts` of another one exports. What is not exported there can change at any time.
- `engine` knows nothing of any other package, calls nothing and reads no clock, so that the same bars always give the same result. Its orders are simulated.
- `accounts` knows nothing of a chart, `analytics`, `chart` and `orders` nothing of each other or of `react`, and `sign-in`, `vite` and `mock` nothing of the others.
  What `react` has for each of the three is only in `@traderspost/react/orders`, `@traderspost/react/chart`, `@traderspost/react/analytics` and `@traderspost/react/backtest`, so that an app without one of them does not need it.
- The rules give facts, such as `{ reason: 'small', loses: 3 }`. English is only in the `text.ts` of `accounts`, `analytics`, `orders` and `chart` and what those export, which an app can leave out.
  The messages of errors are English too.
- The SDK, Vela and `accounts` are peer dependencies: two copies of them in one app would not recognize each other's errors and plugins.
- No React outside of `ui`, `react` and `react-native`, and no CSS outside of `ui` and `react`. What changes is a `Store`, and the app draws it as it likes. Colors and formats are options.
- `react` has the components of a trading app. Where they are on the page is the app's. A component only draws: what it shows and what a key does is in
  `accounts`, `analytics`, `orders` or `chart`, without React, so that another framework can use it.
- `ui` is for what is in any app, and knows nothing of trading. Its `src/*.tsx` are those of shadcn/ui: do not edit them, or the next `npm run update:ui` takes the
  change away. What we want different is a class from `react`, a color in `theme.css`, or a component of `react` around it.
- `react` builds on `ui` wherever that has the part. Do not write a button, a field, a dialog or a menu a second time. Where one of ours is not that of
  `ui`, a comment there says why.
- `react-native` is bundled by Metro, so its imports have no ending, and a file with `.web` in its name is the one for a browser. It is tried out in
  [traderspost-react-native-app](https://github.com/TradersPost/traderspost-react-native-app), on a phone and on a Mac, not by `test:packed`.
- The styles of `ui` and `react` are Tailwind with the prefix `tp:`, built into `dist/styles.css` of `react`, and `src/parts.css` with classes that start with
  `tp-`. All of it is in the layer `components`, so that an app wins. Join classes with `cn` of the package of that name: of two for the same thing the last
  one stays. Colors are the variables of `packages/ui/theme.css`. What sits on a card or a dialog has `surface` as its background, not `background`. A new component goes into `examples/components`,
  `scripts/screenshots.ts` and `docs/components.md` too, and `npm run screenshots` takes the pictures again.

## How the code is written

- Types are strict. No `any`, no `!`: check, or throw with a message that says what is wrong.
- Prices and quantities come as text in the API. Keep the text for what is sent, and use numbers only to draw and to estimate.
- What a broker takes comes from its capabilities. Do not write rules for one broker.
- Nothing runs when a package is imported, so that an app only gets what it uses. Only `@traderspost/react-native/setup` is there for what it does.
- A change of behavior comes with a test. When a package starts to use another endpoint, add it to the mock too.
- What an app sees of a package is in its README. Change both together.
- What an agent needs to know to build with the kit is in `packages/create-app/template/docs/app-kit.md`. Change it when a part is added or renamed.

## Where to look things up

- The API: https://docs.traderspost.io
- The SDK: `node_modules/@traderspost/sdk/README.md` and its types
- The chart: `node_modules/@luxalgo/vela/llms.txt` and `node_modules/@luxalgo/vela/docs/`
