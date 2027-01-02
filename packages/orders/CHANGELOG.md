# @traderspost/orders

## 0.7.2

### Patch Changes

- Updated dependencies [90a6029]
    - @traderspost/accounts@0.13.0

## 0.7.1

### Patch Changes

- Updated dependencies [45fcbfa]
    - @traderspost/accounts@0.12.0

## 0.7.0

### Minor Changes

- Needs `@traderspost/sdk` 0.7.0, whose live stream has messages of a new shape.

### Patch Changes

- Updated dependencies [7790398]
- Updated dependencies [a413b84]
    - @traderspost/accounts@0.11.0

## 0.6.3

### Patch Changes

- Updated dependencies [3b8ac04]
    - @traderspost/accounts@0.10.0

## 0.6.2

### Patch Changes

- Updated dependencies [ecceccd]
    - @traderspost/accounts@0.9.0

## 0.6.1

### Patch Changes

- Updated dependencies [90a1011]
    - @traderspost/accounts@0.8.0

## 0.6.0

### Minor Changes

- ebdf667: `@traderspost/orders/text` has what an order form shows, the menu of a position and the one-tap buttons, without any framework.

### Patch Changes

- Updated dependencies [ebdf667]
    - @traderspost/accounts@0.7.0

## 0.5.1

### Patch Changes

- 0b6d960: One-tap Reverse and Flatten work with a stop loss and a take profit at brokers that cancel one together with the other, as Alpaca does: the second cancel is refused there, and that counted as an order that still works. Copying does not call it a problem either. An order that is over is not shown as working again when a read is older than what the stream told.

    After a read that failed, an empty book is no longer taken for a closed position. One-tap Reverse opens nothing then, Flatten and `getOut` do not say that you are out, and nothing new is opened until the position is known (`reading`).
- Updated dependencies [0b6d960]
    - @traderspost/accounts@0.6.1

## 0.5.0

### Minor Changes

- 4e94a46: `QuickTrader.reverse` works at brokers that do not take one order for it: it closes the position, and opens the other side once it is seen to be closed. `isClosed` of a `QuickEnd` says when it ended in between. The reason `netting` is gone, and `no-short` says that a long position cannot be reversed because the broker sells nothing short.

## 0.4.2

### Patch Changes

- 6696712: The value of an account is right where the broker gives the price of a position some minutes late: only live prices move it. `book.arePricesDelayed` and `PRICES_DELAYED_NOTE` say that a live price is late. A read in between no longer takes away the last read of the balance after a trade. A one-tap order for crypto is done as soon as the position shows it, also where the broker keeps its fee in coins.
- Updated dependencies [6696712]
    - @traderspost/accounts@0.6.0

## 0.4.1

### Patch Changes

- Updated dependencies [a961efa]
    - @traderspost/accounts@0.5.0

## 0.4.0

### Minor Changes

- 435e22c: The person can choose whether open exits are canceled before a position, or all of them, is closed: `reviewOf` has a `choice`, and `chooseCancel` of the confirmation takes the answer. It is on, as before, each time something is asked.

### Patch Changes

- Updated dependencies [435e22c]
    - @traderspost/accounts@0.4.0

## 0.3.1

### Patch Changes

- 4b9c520: `QuickTrader` sells what is held where a broker does not turn a position around with one order, in place of refusing: `sizeOf` says how much a tap sends. `Copier` says when a broker does not trade a kind of symbol at all, and sends an entry with its exits also where the broker of the source tells of them as separate orders. An account is not out of step while a market order of the source still fills. `Trader` cancels the exits of a position before it closes it: `close` and `closeAll` have them as `exits`, and the review names them.
- Updated dependencies [4b9c520]
    - @traderspost/accounts@0.3.0

## 0.3.0

### Minor Changes

- bdc74d7: Add `Copier`: does in your other accounts what happens in one of them, each in a size of its own. It copies orders with their exits and changes, or market orders when something fills. It is off until the person turns it on, never sends an order twice, and an exit never opens a position. `getOut` closes a whole account.

## 0.2.0

### Minor Changes

- 026f15a: New: `QuickTrader`, for buttons that buy, sell, reverse and flatten without a question before each order. The person turns it on, for one symbol in one
  account up to a size. `exitsAt` works out a take profit and a stop loss so many ticks from the price.

### Patch Changes

- Updated dependencies [026f15a]
    - @traderspost/accounts@0.2.1

## 0.1.0

### Minor Changes

- 333e238: First version, taken out of the [TradersPost chart demo](https://github.com/TradersPost/traderspost-chart-demo): what an order form offers, the size
  of an order by what it may lose, and orders that are previewed, confirmed by the person and sent once.

### Patch Changes

- Updated dependencies [cfba505]
    - @traderspost/accounts@0.2.0
