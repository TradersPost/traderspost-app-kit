---
"@traderspost/mock": patch
---

Answer a program on the Java SDK, which got a 401 on every call: Java offers HTTP/2 with an `Upgrade` header, and the mock took that for a stream. Needs Node 24.9 or newer; on an older 24, Java still gets the 401.
