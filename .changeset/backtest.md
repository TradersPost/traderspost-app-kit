---
'@traderspost/runner': minor
'@traderspost/react': minor
'@traderspost/chart': minor
'@traderspost/analytics': minor
'@traderspost/create-app': patch
---

`@traderspost/runner` is new: it tries a strategy of `@traderspost/engine` on real bars, and gives what it made in the form of Analytics. `@traderspost/react/backtest` has the fields for it, `Results` takes anything that answers as Analytics does, and a chart shows the trades of a test with `overlay.showTested` and goes to a time with `lookAt`
