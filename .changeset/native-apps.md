---
"@traderspost/accounts": minor
"@traderspost/chart": minor
"@traderspost/sign-in": minor
---

For apps on a phone: `Session` signs in without a page and keeps the tokens where the app says, `takeBack()` of the stream takes it back when the app is opened again, `@traderspost/chart/prices` has the price of a symbol without the chart, and books and charts take a `LiveSource`, so that a chart in a web view can use the stream of the app. Lists in texts no longer need `Intl.ListFormat`, which the JavaScript of a phone lacks.
