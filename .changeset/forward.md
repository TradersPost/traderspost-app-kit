---
"@traderspost/runner": minor
"@traderspost/engine": minor
"@traderspost/mock": minor
"@traderspost/accounts": patch
---

A strategy runs on live bars. `Forward` of the runner fills its orders in a simulation at the live price and sends each fill as a signal to a strategy at TradersPost, or only simulates. With a `FileJournal` it goes on after a restart, and `npx traderspost-run` does all of it on a server. `Run` of the engine follows the price inside a bar with `move`. The mock takes signals and says when a bar closes. A live stream whose sign-in ended is now `lost`, and one of TradersPost's own data whose feed is down is `connecting`, where both looked live.
