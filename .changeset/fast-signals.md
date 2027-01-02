---
"@traderspost/runner": minor
---

A signal of a live run leaves sooner: the connection is open before a bar ends, the journal keeps its file open, and nothing that can wait goes before the signal. A journal of your own can have `addSoon` for entries nobody waits for
