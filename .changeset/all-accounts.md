---
'@traderspost/accounts': minor
'@traderspost/chart': minor
---

`Portfolio` follows several accounts at once, with totals for each currency, what is held by symbol, and all open orders.

- The accounts share their subscriptions, and `book.close()` stops following one.
- `@traderspost/accounts/text` says orders and positions in English. The formats that `@traderspost/chart` exports are the same ones.
- `Worth` has its `currency`, and `book.openProfit` the open profit of all positions.
- An account that cannot be read says so in `balance.state` too, instead of `loading` for good.
- A balance is read with one request less.

If you make an `Account` yourself, it now needs `equityHasProfit`.
