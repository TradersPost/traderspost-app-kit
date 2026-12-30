---
"@traderspost/accounts": minor
"@traderspost/orders": patch
---

The value of an account is right where the broker gives the price of a position some minutes late: only live prices move it. `book.arePricesDelayed` and `PRICES_DELAYED_NOTE` say that a live price is late. A read in between no longer takes away the last read of the balance after a trade. A one-tap order for crypto is done as soon as the position shows it, also where the broker keeps its fee in coins.
