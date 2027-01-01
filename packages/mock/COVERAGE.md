# What the mock has of the API

All 96 calls of the SDK are in the mock. A test compares this page with the SDK, so that a new call cannot be forgotten. "Full" means that the call
does what it says, with its filters, pages, permissions, `dry_run` and errors, and that everything else in the mock knows of it afterwards.

## Calls

### The customer, brokers and symbols

| Call                            | What the mock does                            |
| ------------------------------- | --------------------------------------------- |
| `GET account`                   | Full                                          |
| `GET brokers`                   | Full, ten brokers                             |
| `GET brokers/{id}`              | Full                                          |
| `GET brokers/{id}/capabilities` | Full, and what it says is what the mock takes |
| `GET stocks/dividends`          | Full, invented                                |
| `GET stocks/splits`             | Full, invented                                |
| `GET tickers`                   | Full, 35 symbols and their contracts          |
| `GET tickers/{id}`              | Full                                          |

### Connections and accounts

| Call                                                 | What the mock does                                                                                                                 |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `GET connection-accounts`                            | Full                                                                                                                               |
| `POST connection-accounts/delete`                    | Full                                                                                                                               |
| `POST connection-accounts/disable`                   | Full                                                                                                                               |
| `POST connection-accounts/enable`                    | Full                                                                                                                               |
| `POST connection-accounts/lock`                      | Full                                                                                                                               |
| `DELETE connection-accounts/{id}`                    | Full                                                                                                                               |
| `GET connection-accounts/{id}`                       | Full                                                                                                                               |
| `GET connection-accounts/{id}/bars`                  | Full, from invented prices or a recording. None of options                                                                         |
| `GET connection-accounts/{id}/broker-account`        | Full                                                                                                                               |
| `POST connection-accounts/{id}/disable`              | Full                                                                                                                               |
| `POST connection-accounts/{id}/enable`               | Full                                                                                                                               |
| `POST connection-accounts/{id}/lock`                 | Full                                                                                                                               |
| `GET connection-accounts/{id}/options/expirations`   | Full                                                                                                                               |
| `GET connection-accounts/{id}/options/strikes`       | Full                                                                                                                               |
| `DELETE connection-accounts/{id}/orders`             | Full                                                                                                                               |
| `POST connection-accounts/{id}/orders`               | Full: it fills, moves the cash and the position, and ends in Analytics                                                             |
| `GET connection-accounts/{id}/orders`                | Full                                                                                                                               |
| `DELETE connection-accounts/{id}/orders/{order_id}`  | Full                                                                                                                               |
| `GET connection-accounts/{id}/orders/{order_id}`     | Full                                                                                                                               |
| `PATCH connection-accounts/{id}/orders/{order_id}`   | Full, with a new id at OANDA as the real one has                                                                                   |
| `DELETE connection-accounts/{id}/positions`          | Full                                                                                                                               |
| `GET connection-accounts/{id}/positions`             | Full                                                                                                                               |
| `DELETE connection-accounts/{id}/positions/{symbol}` | Full                                                                                                                               |
| `GET connection-accounts/{id}/positions/{symbol}`    | Full                                                                                                                               |
| `GET connection-accounts/{id}/quote`                 | Full                                                                                                                               |
| `GET connection-accounts/{id}/quotes`                | Full                                                                                                                               |
| `POST connection-accounts/{id}/reset`                | Full                                                                                                                               |
| `GET connection-accounts/{id}/verification`          | Full, and follows the scenario                                                                                                     |
| `POST connections`                                   | Partly: a paper account of TradersPost is made at once. For any other broker the answer names a page, which the mock does not have |
| `GET connections`                                    | Full                                                                                                                               |
| `POST connections/delete`                            | Full                                                                                                                               |
| `POST connections/disable`                           | Full                                                                                                                               |
| `POST connections/enable`                            | Full                                                                                                                               |
| `POST connections/lock`                              | Full                                                                                                                               |
| `DELETE connections/{id}`                            | Full                                                                                                                               |
| `GET connections/{id}`                               | Full                                                                                                                               |
| `POST connections/{id}/disable`                      | Full                                                                                                                               |
| `POST connections/{id}/enable`                       | Full                                                                                                                               |
| `POST connections/{id}/lock`                         | Full                                                                                                                               |

### Prices and hours

| Call                            | What the mock does                                                   |
| ------------------------------- | -------------------------------------------------------------------- |
| `GET market-data/{source}/bars` | Full, the same bars                                                  |
| `GET market/calendar`           | Full                                                                 |
| `GET market/clock`              | Full. Always open, or with the real hours and the holidays of stocks |

### Strategies and subscriptions

| Call                                     | What the mock does                                                 |
| ---------------------------------------- | ------------------------------------------------------------------ |
| `POST strategies`                        | Full                                                               |
| `GET strategies`                         | Full                                                               |
| `POST strategies/delete`                 | Full                                                               |
| `POST strategies/disable`                | Full                                                               |
| `POST strategies/enable`                 | Full                                                               |
| `DELETE strategies/{id}`                 | Full                                                               |
| `GET strategies/{id}`                    | Full                                                               |
| `PATCH strategies/{id}`                  | Full, and goes on to the subscriptions that have the same settings |
| `POST strategies/{id}/access`            | Partly: whoever is asked has access at once. No email is sent      |
| `GET strategies/{id}/access`             | Full                                                               |
| `POST strategies/{id}/access/delete`     | Full                                                               |
| `POST strategies/{id}/disable`           | Full                                                               |
| `POST strategies/{id}/enable`            | Full                                                               |
| `POST strategies/{id}/rotate-webhook`    | Full. The old address is refused after it                          |
| `GET strategies/{id}/webhook`            | Full. The address works, and takes what TradingView sends          |
| `POST subscriptions`                     | Full                                                               |
| `GET subscriptions`                      | Full                                                               |
| `POST subscriptions/delete`              | Full                                                               |
| `POST subscriptions/disable`             | Full                                                               |
| `POST subscriptions/enable`              | Full                                                               |
| `GET subscriptions/ticker-rollover`      | Partly: `recent_rollovers` is always empty                         |
| `DELETE subscriptions/{id}`              | Full                                                               |
| `GET subscriptions/{id}`                 | Full                                                               |
| `PATCH subscriptions/{id}`               | Full                                                               |
| `POST subscriptions/{id}/disable`        | Full                                                               |
| `POST subscriptions/{id}/enable`         | Full                                                               |
| `POST subscriptions/{id}/live-readiness` | Full                                                               |

### Signals and trades

| Call                         | What the mock does                                                       |
| ---------------------------- | ------------------------------------------------------------------------ |
| `GET signals`                | Full                                                                     |
| `POST signals`               | Full: it makes a trade for each subscription, and the trade sends orders |
| `POST signals/build`         | Full                                                                     |
| `GET signals/{id}`           | Full                                                                     |
| `GET trades`                 | Full                                                                     |
| `GET trades/{id}`            | Full                                                                     |
| `PATCH trades/{id}`          | Full                                                                     |
| `POST trades/{id}/approve`   | Full                                                                     |
| `POST trades/{id}/mark-read` | Full                                                                     |
| `POST trades/{id}/reject`    | Full                                                                     |
| `POST trades/{id}/retry`     | Full                                                                     |
| `POST trades/{id}/unqueue`   | Full                                                                     |

### Results

| Call                           | What the mock does |
| ------------------------------ | ------------------ |
| `GET analytics/breakdown`      | Full               |
| `GET analytics/calendar`       | Full               |
| `GET analytics/cumulative-pnl` | Full               |
| `GET analytics/summary`        | Full               |
| `GET analytics/trades`         | Full               |
| `GET analytics/trades/{id}`    | Full               |

### Streams

| Call                      | What the mock does |
| ------------------------- | ------------------ |
| `POST streaming/sessions` | Full               |

## Streams

| Message                                                                   | When                                                                                                                                      |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `hello`, `subscribed`, `unsubscribed`, `modified`, `reauthorized`, `pong` | Full. An answer to what was asked                                                                                                         |
| `quote`, `bar`                                                            | Every second, for a symbol of an account or of a source. `closed` bars when they end                                                      |
| `order`                                                                   | `created`, `updated`, `partially_filled`, `filled`, `canceled`, `rejected`, `expired`, `replaced`                                         |
| `position`                                                                | After every fill, also when it is closed                                                                                                  |
| `snapshot`                                                                | `subscribe`, `client_requested`, `access_changed`, and `upstream_reconnected` in `stream-drops`                                           |
| `signal`, `trade`, `analytics`                                            | What comes of a signal, and every new result                                                                                              |
| `status`                                                                  | In `connection-lost`, `broker-down` and `stream-drops`                                                                                    |
| `access.changed`                                                          | After an account was added, deleted, or turned on or off                                                                                  |
| `error`                                                                   | `invalid_json`, `unknown_op`, `validation_failed`, `not_found`, `wrong_endpoint`, `limit_exceeded`, `message_too_large`, `invalid_ticket` |
| `goodbye`                                                                 | `going_away` with every change of the scenario, `replaced` with a fourth connection                                                       |

It closes a connection with 4400, 4403, 4408, 4409 and 4503, and refuses a wrong ticket with HTTP 401.

Left out: a slower pace with `min_interval_ms`, which is only said back, a connection that ends as it is idle (4410) or after its 15 minutes (4401),
and snapshots in more than one part.

## Errors

| Status   | Codes                                                                                                                                                                                                                                                                                                    | How to get it                                                               |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| 400      | `invalid_json`, `invalid_cursor`, `invalid_idempotency_key`                                                                                                                                                                                                                                              | Send it                                                                     |
| 401      | `authentication_required`, `invalid_token`                                                                                                                                                                                                                                                               | Without a token, or `sign-in-expired`                                       |
| 402      | `billing_required`                                                                                                                                                                                                                                                                                       | `billing-stopped`                                                           |
| 403      | `insufficient_scope`                                                                                                                                                                                                                                                                                     | `read-only`, `no-live-trading`, or a sign-in with fewer permissions         |
| 404      | `not_found`, `order_not_found`, `position_not_found`                                                                                                                                                                                                                                                     | Ask for what is not there                                                   |
| 405      | `method_not_allowed`                                                                                                                                                                                                                                                                                     | Send it                                                                     |
| 409      | `connection_account_disabled`, `entry_locked`, `order_not_modifiable`, `trade_action_not_allowed`                                                                                                                                                                                                        | Turn the account off, or `daily-limit`                                      |
| 413, 415 | `payload_too_large`, `unsupported_media_type`                                                                                                                                                                                                                                                            | Send it                                                                     |
| 422      | `validation_failed`, `invalid_symbol`, `ticker_not_found`, `invalid_payload`, `idempotency_key_reused`, `unsupported_modify_field`, `bars_not_available`, `broker_does_not_support_quotes`, `broker_does_not_support_options`, `connection_unavailable`, `strategy_unavailable`, `not_traderspost_paper` | Send it                                                                     |
| 422      | `order_refused`                                                                                                                                                                                                                                                                                          | An order that the broker does not take, such as a trailing stop at Coinbase |
| 422      | `order_rejected`                                                                                                                                                                                                                                                                                         | `orders-rejected`, or more than a cash account can pay                      |
| 429      | `rate_limited`                                                                                                                                                                                                                                                                                           | `rate-limited`                                                              |
| 500      | `internal_error`                                                                                                                                                                                                                                                                                         | `api-errors`                                                                |
| 501      | `not_in_mock`                                                                                                                                                                                                                                                                                            | Only here: a path that the SDK does not have                                |
| 502      | `broker_request_failed`                                                                                                                                                                                                                                                                                  | `connection-lost`, `broker-down`                                            |
| 503      | `service_unavailable`                                                                                                                                                                                                                                                                                    | `api-down`, `stream-unavailable`                                            |

## What is not as in TradersPost

- The paper account of TradersPost takes brackets and streams its orders, so that all of an app can be tried in one account.
- Every market is open at any hour from the day that the mock starts on, and the clock and the calendar say so. With `hours: 'real'`, and in `market-hours` and `market-closed`, they have
  their real hours and holidays.
- There are no futures on coins, and no connection that has a paper and a live account under one id.
- A deleted or refused call gives its idempotency key free again. TradersPost keeps some of them.
