# @traderspost/sign-in

"Sign in to TradersPost" for an app that is only a page in the browser. No server, no secret, and nothing to register first. Part of the
[TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

```bash
npm install @traderspost/sign-in @traderspost/sdk
```

It is not on npm yet. Until then take the file of each `@traderspost` package from the
[newest release](https://github.com/TradersPost/traderspost-app-kit/releases/latest), whose text has the whole command. The SDK is on npm.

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
| `scopes`  | What it asks for when it is opened with `?iss=` and the address of the API. It then starts the sign-in at once, without a click          |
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
where the tokens are kept. [`traderspost-react-native-app`](https://github.com/TradersPost/traderspost-react-native-app) does it with the keychain.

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

## A program on a computer

A script, a bot or a desktop app signs in with `@traderspost/sign-in/node`. It opens TradersPost in the browser of the person, and waits until
they come back from there. The program never sees their password.

```ts
import { createClient } from '@traderspost/sdk'
import { LOOK_SCOPES } from '@traderspost/sign-in'
import { ProgramSignIn } from '@traderspost/sign-in/node'

const signIn = new ProgramSignIn({ appName: 'My bot' })
if (!signIn.isSignedIn && (await signIn.start(LOOK_SCOPES)) !== 'signed-in') {
    throw new Error('Sign in to TradersPost first.')
}
const client = createClient(signIn.clientOptions)
```

| Option    | What it is                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `appName` | The name the person sees when they allow your program, and later in their account                                              |
| `store`   | Where the sign-in is kept. Default: the keychain of the Mac. On Windows and Linux you have to give one, as there is no default |
| `open`    | Shows the person a page. Default: opens it in their browser. The browser has to be on the same computer                        |
| `api`     | Another API, such as [`@traderspost/mock`](https://github.com/TradersPost/traderspost-app-kit/tree/main/packages/mock)         |

- `start` gives `'signed-in'`, `'refused'` when the person did not allow it, or `'failed'`, also when nobody came back in ten minutes. `cancel()`
  stops waiting, and `end()` signs out at TradersPost too.
- With `store: memory()` the sign-in is gone when the program ends. Do not keep it in a file that others can read.
- **Two copies of a program need a sign-in each.** They would both renew the same one, and that ends it. Give each a name:
  `store: keychain('second')`.

## Only paper accounts

`PaperGate` is for a program that you do not trust with real money, such as a bot that you are still testing or one that an AI wrote. It is a small
server on your computer between the program and TradersPost. The program gets the address of the gate and a key that only works there, and never
your token.

```ts
import { PaperGate } from '@traderspost/sign-in/node'

const gate = new PaperGate({ token: () => signIn.token() })
const baseUrl = await gate.listen()

// In the program:
const client = createClient({ baseUrl, token: gate.key })
```

| Through the gate                                  |                                                   |
| ------------------------------------------------- | ------------------------------------------------- |
| Reading, prices and live streams                  | Yes                                               |
| Orders and positions in a paper account           | Yes                                               |
| Orders and positions in any other account         | No, also when it is not known what the account is |
| The address of a webhook                          | No: whoever has it can trade past the gate        |
| Signals, strategies, settings and everything else | Only reading                                      |

What it refuses is a `403` with the code `paper_only`. It asks TradersPost what an account is before the first order there.

**Ask for paper trading only, too:** `tradeScopes(false)`. Then TradersPost itself refuses orders with real money.

The gate only guards what goes through it. It does not lock up a program that runs as you: one that is out to do harm could look for your files and
your other sign-ins. Run such a program in a sandbox that only reaches the gate.

## License

[Apache 2.0](LICENSE)
