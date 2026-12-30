---
'@traderspost/accounts': patch
'@traderspost/orders': patch
---

One-tap Reverse and Flatten work with a stop loss and a take profit at brokers that cancel one together with the other, as Alpaca does: the second cancel is refused there, and that counted as an order that still works. Copying does not call it a problem either. An order that is over is not shown as working again when a read is older than what the stream told.

After a read that failed, an empty book is no longer taken for a closed position. One-tap Reverse opens nothing then, Flatten and `getOut` do not say that you are out, and nothing new is opened until the position is known (`reading`).
