# My trading app

A trading app on [TradersPost](https://traderspost.io), for any broker it supports: a chart with your trades on it, an order form, and your positions
and orders, live. It is the start of your own app. Change all of it.

## Run it

You need [Node](https://nodejs.org) 24 or newer:

```bash
npm install
npm run demo
```

Open http://127.0.0.1:8906 and choose "Sign in to TradersPost", then "Allow". The accounts and prices are invented and gone when you stop it.

`npm run dev` runs it with your own TradersPost account. It can trade in paper accounts, and only look at live ones. The public API is not open to
everyone yet: the [documentation](https://docs.traderspost.io) has the news.

## Make it yours

Open this folder in an AI coding agent such as Claude Code, Codex or Cursor, and say what you want:

```text
Read AGENTS.md and docs/app-kit.md first. I want to turn this into my own app:
<what it should do, and for whom>.

Ask me what you need to know, and show me a short plan before you change anything.
Try it out with the invented accounts of `npm run demo`, never with a live account.
When it works, run `npm run check` and `npm run test:e2e`, and show me how it looks.
```

[docs/app-kit.md](docs/app-kit.md) tells the agent what there is to build with, and what must never break.

> **Not trading advice.** What this app does with your money is up to you. Before you trade real money with it, have the code that sends orders
> reviewed, and try it on a paper account.

To put it online, run `npm run build` and serve `dist/` over `https` at the root of a domain. Keep the Vela mark on the chart and the `NOTICE.txt` in
the build: the license of the chart asks for both.
