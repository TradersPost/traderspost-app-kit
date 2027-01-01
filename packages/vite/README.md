# @traderspost/vite

The build of an app on TradersPost with [Vite](https://vite.dev). The tokens of a person are in the page, so it runs no script of others and talks to
TradersPost only. Part of the [TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

```bash
npm install --save-dev @traderspost/vite vite
```

It is not on npm yet. Until then take its file from the
[newest release](https://github.com/TradersPost/traderspost-app-kit/releases/latest), whose text has the whole command.

```ts
// vite.config.ts
import { traderspost } from '@traderspost/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
    plugins: [react(), traderspost({ port: 8900 })],
})
```

Put this in the head of `index.html`. The build stops when it is missing:

```html
<meta http-equiv="Content-Security-Policy" content="%CONTENT_SECURITY_POLICY%" />
```

## What it does

- **A content security policy.** Scripts of your app only, connections to the API only, and images from your app and the logos of TradersPost.
- **One address:** `http://127.0.0.1` with your port. TradersPost sends people back to it after the sign-in, so a port that is taken is an error.
- **The licenses go with it.** A `NOTICE` file beside `index.html` is in the build as `NOTICE.txt`.

| Option    |                                                                      |
| --------- | -------------------------------------------------------------------- |
| `port`    | The port on your computer                                            |
| `connect` | Other addresses the page may call, as `['https://news.example.com']` |
| `images`  | Other addresses the page may show images from                        |

`VITE_TRADERSPOST_API` in the environment or an `.env.local` is another API, such as `http://127.0.0.1:8903` of
[`@traderspost/mock`](https://github.com/TradersPost/traderspost-app-kit/tree/main/packages/mock).

A frame around your page cannot be forbidden from a `<meta>`. Send the header `Content-Security-Policy: frame-ancestors 'none'` where you host it.

## Your own indicators and strategies

`library()` gives an app the indicators and strategies that you keep in a folder, one file for each. The same file is drawn on a chart and used in a
test. Add it beside `traderspost()`:

```ts
plugins: [react(), library(), traderspost({ port: 8900 })]
```

```ts
import { addIndicators } from '@traderspost/chart'
import { indicators, strategies, problems } from 'virtual:traderspost-library'

// Before the charts are made. Each is then in the list of indicators of every chart.
addIndicators(indicators)
```

They are in `library/indicators` and `library/strategies` of the app. `TRADERSPOST_LIBRARY` in the environment is one more such folder, for all of your
apps. The page follows when a file changes. One with a mistake is in `problems`, and the others work. What is built has what was there when it was built.
How to write one is in the README of [`@traderspost/engine`](https://github.com/TradersPost/traderspost-app-kit/tree/main/packages/engine). For its types, put
`"types": ["@traderspost/vite/library"]` in `tsconfig.json`.

## License

[Apache 2.0](LICENSE)
