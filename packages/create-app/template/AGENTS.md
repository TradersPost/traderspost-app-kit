# Rules for working on this app

For AI coding agents and for people. It is a trading app on TradersPost, made with the
[TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

**Read [docs/app-kit.md](docs/app-kit.md) before you change anything about accounts, charts or orders.** It says which part to use for what, and what
must never break. The most important: never try anything on a real account, never send an order without a yes, and never send one twice.

## Commands

|                    |                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------- |
| `npm run demo`     | Runs the app on invented accounts, at http://127.0.0.1:8906. **Use this while you work**                |
| `npm run dev`      | Runs it at the same address with the accounts of whoever signs in. For the person, not for you          |
| `npm run check`    | Lint, types and build. Has to pass before a change is done                                              |
| `npm run test:e2e` | The built app in a browser, on invented accounts. The first time, run `npx playwright install chromium` |
| `npm run format`   | Formats the code                                                                                        |

## Where things are

|                  |                                                                                               |
| ---------------- | --------------------------------------------------------------------------------------------- |
| `src/app.ts`     | Everything behind the page: the account, the chart, the order form. It knows nothing of React |
| `src/Page.tsx`   | The page                                                                                      |
| `src/main.tsx`   | The sign-in page and the start                                                                |
| `src/sign-in.ts` | The name of the app, and what it asks to be allowed                                           |
| `src/styles.css` | The layout and your colors                                                                    |
| `mock/start.ts`  | The invented accounts of `npm run demo`. Change them to try what the app is for               |
| `e2e/`           | Browser tests                                                                                 |

## When this becomes an app of its own

- Give it a name in `src/sign-in.ts`, `index.html` and `package.json`. Do not call it TradersPost or use its logo: both are trademarks.
- Write below what the app is for and what was decided, so that the next agent knows it too.

## About this app

Nothing yet. Say here what it does and for whom.
