---
'@traderspost/orders': patch
---

`QuickTrader` sells what is held where a broker does not turn a position around with one order, in place of refusing: `sizeOf` says how much a tap sends. `Copier` says when a broker does not trade a kind of symbol at all, and sends an entry with its exits also where the broker of the source tells of them as separate orders. An account is not out of step while a market order of the source still fills. `Trader` cancels the exits of a position before it closes it: `close` and `closeAll` have them as `exits`, and the review names them.
