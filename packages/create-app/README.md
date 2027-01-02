# @traderspost/create-app

Makes a trading app on TradersPost for you and your AI coding agent to build on: a chart with your trades on it, an order form, and live positions and
orders, for any broker TradersPost supports. Part of the [TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

```bash
npx https://github.com/TradersPost/traderspost-app-kit/releases/download/v0.27.0/create-app.tgz my-app
cd my-app
npm install
npm run demo
```

You need [Node](https://nodejs.org) 24 or newer, and no account: `npm run demo` runs it on invented ones. Then open the folder in an agent such as
Claude Code, Codex or Cursor, and say what your app should do.

The app is small on purpose, at a few hundred lines. Its `AGENTS.md` tells the agent where things are, and `docs/app-kit.md` which part of the App Kit
to use for what, how to try a change, and what must never break in an app that trades.

## For an app you have

This adds only that guide, as `docs/app-kit.md`:

```bash
npx https://github.com/TradersPost/traderspost-app-kit/releases/download/v0.27.0/create-app.tgz --guide
```

Then add a line to the `AGENTS.md` or `CLAUDE.md` of your app, so that the agent reads it.

## License

[Apache 2.0](LICENSE)
