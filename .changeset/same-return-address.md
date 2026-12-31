---
"@traderspost/sign-in": patch
---

An app at an address without a path, such as a React Native app in a browser at `http://127.0.0.1:8090`, can sign in. It registered the address with a slash at the end and asked to come back to the one without it, which TradersPost refuses.
