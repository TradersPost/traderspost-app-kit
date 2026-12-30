# @traderspost/vite

The build of an app on TradersPost with [Vite](https://vite.dev). The tokens of a person are in the page, so it runs no script of others and talks to
TradersPost only. Part of the [TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

```bash
npm install --save-dev @traderspost/vite vite
```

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

## License

[Apache 2.0](LICENSE)
