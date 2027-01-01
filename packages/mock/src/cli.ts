#!/usr/bin/env node
// Runs the mock by itself, as the README says.
import { parseArgs } from 'node:util'
import { SCENARIOS } from './scenarios.ts'
import { startMock } from './server.ts'

const HELP = `A pretend TradersPost API with invented accounts, prices and orders. Nothing in it is real, and all of it is gone when it stops.

  --port <number>  The port, 8898 when it is left out. 0 takes one that is free
  --from <date>    Starts the market at a moment in the past, such as 2026-03-02T14:30Z
  --speed <times>  How many times as fast the time goes there, at most 600
  --hours <which>  "always" trades at any hour, and is used when it is left out. "real" keeps the hours of each market
  --scenario <name>
                   What it is like, "default" when it is left out
  --scenarios      Lists the scenarios
  --help           Shows this
`

const { values } = parseArgs({
    options: {
        port: { type: 'string', default: '8898' },
        from: { type: 'string' },
        speed: { type: 'string' },
        hours: { type: 'string' },
        scenario: { type: 'string' },
        scenarios: { type: 'boolean', default: false },
        help: { type: 'boolean', default: false },
    },
})
if (values.help) {
    console.log(HELP)
} else if (values.scenarios) {
    const longest = Math.max(...SCENARIOS.map(({ name }) => name.length))
    for (const { name, description } of SCENARIOS) {
        console.log(`  ${name.padEnd(longest)}  ${description}`)
    }
} else {
    const { url, token, scenario } = await startMock({
        port: Number(values.port),
        ...(values.scenario && { scenario: values.scenario }),
        ...((values.from ?? values.speed ?? values.hours) !== undefined && {
            market: {
                ...(values.from && { from: values.from }),
                ...(values.speed && { speed: Number(values.speed) }),
                ...(values.hours && {
                    hours: values.hours as 'always' | 'real',
                }),
            },
        }),
    })
    console.log(`A pretend TradersPost API is at ${url}

  The base URL for the SDK   ${url}
  A token to sign in with    ${token}
  The scenario               ${scenario.name}: ${scenario.description}

Another one while it runs, out of those that GET ${url}/mock/scenarios lists:

  curl -X PUT ${url}/mock/scenario -d '{"name":"crash"}'

Its accounts, prices and orders are invented, and gone when it stops. Stop it with Ctrl+C.`)
}
