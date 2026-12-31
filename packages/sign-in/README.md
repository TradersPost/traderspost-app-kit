# @traderspost/sign-in

"Sign in to TradersPost" for an app that is only a page in the browser. No server, no secret, and nothing to register first. Part of the
[TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

```bash
npm install @traderspost/sign-in @traderspost/sdk
```

```ts
import { createClient, Scope } from '@traderspost/sdk'
import { SignIn } from '@traderspost/sign-in'

const signIn = new SignIn({ appName: 'My trading app' })

// Once, when the page loads. It finishes a sign-in when the person comes back from one.
const result = await signIn.resume()

if (signIn.isSignedIn) {
    const client = createClient(signIn.clientOptions)
    signOutButton.onclick = () => signIn.end()
} else {
    // 'refused' when the person did not allow it, 'failed' when something went wrong.
    showSignInPage(result)
    signInButton.onclick = () =>
        signIn.start([Scope.ReadAccount, Scope.ReadTrading])
}
```

`start` goes to TradersPost, where the person signs in and sees your app's name and what it asks for. Then they are back at the address they left.
[`examples/sign-in`](https://github.com/TradersPost/traderspost-app-kit/tree/main/examples/sign-in) is a whole page with it.

## Options

| Option    | What it is                                                                                                                               |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `appName` | The name the person sees when they allow your app, and later in their account                                                            |
| `home`    | Where your app is, when that is not the top of the site: `home: '/my-app/'` for GitHub Pages. The page there has to call `resume()`      |
| `api`     | Another API, such as [`@traderspost/mock`](https://github.com/TradersPost/traderspost-app-kit/tree/main/packages/mock)                   |
| `onEnded` | Called when the sign-in ended by itself, as when the person ended it in their account. Without it the page loads again and is signed out |

## Ask for little

| Scope                           | Your app may                          |
| ------------------------------- | ------------------------------------- |
| `ReadAccount`, `ReadTrading`    | See accounts, positions and orders    |
| `StreamMarket`, `StreamTrading` | Get prices, orders and positions live |
| `WriteTradingPaper`             | Trade without real money              |
| `WriteTradingLive`              | Trade with real money                 |

`LOOK_SCOPES` has those of an app that only looks, and `tradeScopes(isLive)` those of one that trades.

The person can allow less than you ask for: `signIn.scopes` has what they allowed. To ask for more later, such as live trading, call `start` again
with all of the scopes. When they refuse, the sign-in they had stays.

## What it takes care of

- **A refresh token is never sent twice,** as that ends the whole sign-in. It is gone from the tab before it is sent, and calls that come
  together wait for one renewal.
- **One sign-in for each tab.** A tab that is duplicated gets a copy of the sign-in and forgets it, so that the two do not end each other's.
- **The code goes out of the address** and the history before it is used.
- **Signing out ends it at TradersPost too,** with its live streams.
- **Each browser registers itself** as an app at TradersPost, once, and again when TradersPost would have deleted it for not being used.

## Where the tokens are

In the `sessionStorage` of the tab, and gone when it closes. `localStorage` only has the ID of the app, which is not a secret.

Every script on your page can read them. Load no scripts of others next to it, set a
[content security policy](https://developer.mozilla.org/docs/Web/HTTP/Guides/CSP), and host it over HTTPS (`localhost` is fine without).

An app with a server can keep the tokens there instead: use `OAuth` of the
[SDK](https://github.com/TradersPost/traderspost-typescript-sdk) for that, not this package.

## An app on a phone

`Session` is the same sign-in without a page. The app opens the address that `start` gives, hands the one it came back with to `finish`, and says
where the tokens are kept. [`traderspost-mobile-demo`](https://github.com/TradersPost/traderspost-mobile-demo) does it with the keychain.

```ts
const session = new Session({
    api,
    appName: 'My app',
    tab: keychain,
    browser: storage,
})
const url = await session.start('com.example.app:/signed-in', LOOK_SCOPES)
// The person comes back to com.example.app:/signed-in?code=...
await session.finish(cameBackWith)
```

## License

[Apache 2.0](LICENSE)
