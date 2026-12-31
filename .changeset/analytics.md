---
"@traderspost/analytics": minor
"@traderspost/accounts": minor
"@traderspost/react": minor
"@traderspost/mock": minor
"@traderspost/create-app": patch
---

`@traderspost/analytics` is new: how somebody traded, from TradersPost Analytics, with filters, a calendar and every trade. `@traderspost/react/analytics` draws it: `ResultFilters`, `ResultTotals`, `PnlCurve`, `PnlCalendar`, `BreakdownBars`, `HourBars`, `MetricList`, `ResultsTable`, `ResultDialog` and `QualityNote`. `stream.analytics` tells when the results changed. The mock has the results of 200 days, and `addResult` adds one. It now refuses a read without the scope the API asks for.
