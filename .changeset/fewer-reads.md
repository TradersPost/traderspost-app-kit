---
"@traderspost/accounts": minor
"@traderspost/chart": minor
---

Fewer and faster reads. The balance is read together with the positions, and the accounts together with the stream. `patientFetch` keeps what a broker can do, what a symbol is and the options of a symbol for a while. A chart keeps its bars for the person who goes back to a timeframe, and reads none for a page that is hidden. An order that was not filled costs one read of the balance instead of two. `new Portfolio(…, { history: false })` leaves out the orders that are over, and `book.arePricesRefused` says that the plan allows no more live prices.
