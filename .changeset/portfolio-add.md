---
'@traderspost/accounts': minor
---

`Portfolio` has `add` for one more account, so an app reads only the accounts it shows. An exit that is changed keeps its entry where the broker gives it a new ID. `AccountBook` reads again when an exit seems to outlive its position, as not every broker tells of each.
