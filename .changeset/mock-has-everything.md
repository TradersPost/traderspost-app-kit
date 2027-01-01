---
'@traderspost/mock': minor
'@traderspost/create-app': patch
---

The mock has every call of the API and every message of the streams, with pages, filters, permissions, previews and errors as the API has them. A signal becomes a trade and an order, and a closed position ends in Analytics. `COVERAGE.md` lists all of it.

Scenarios say what it is like: a person without a broker, a closed market, a crash, a broker or an API that is away, an expired sign-in, and many more. Choose one with `startMock({ scenario })`, `MOCK_SCENARIO` or `--scenario`, and another one while it runs with `mock.play()` or `PUT /mock/scenario`. `SCENARIOS` and `GET /mock/scenarios` list them.

There are five more brokers, more symbols, options, and accounts of every kind.

Some errors have other codes than before, as they are now those of the API: `invalid_token` in place of `unauthorized`, `invalid_symbol` in place of `unknown_symbol`, `order_refused` for an order that the broker cannot take, and `order_not_modifiable` with a 409 in place of `order_not_open`.

Prices of everything move at any hour, now those of stocks too. The days before the mock started have their real hours. `market: { hours: 'real' }`, `MOCK_HOURS=real` or the scenario `market-hours` give each market its real hours and holidays.
