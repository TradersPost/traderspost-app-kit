---
'@traderspost/orders': minor
'@traderspost/mock': patch
---

`QuickTrader.reverse` works at brokers that do not take one order for it: it closes the position, and opens the other side once it is seen to be closed. `isClosed` of a `QuickEnd` says when it ended in between. The reason `netting` is gone, and `no-short` says that a long position cannot be reversed because the broker sells nothing short.
