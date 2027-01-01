#!/usr/bin/env node
// Runs the mock by itself, as the README says.
import { parseArgs } from 'node:util'
import { startMock } from './server.ts'

const HELP = `A pretend TradersPost API with invented accounts, prices and orders. Nothing in it is real, and all of it is gone when it stops.

  --port <number>  The port, 8898 when it is left out. 0 takes one that is free
  --from <date>    Starts the market at a moment in the past, such as 2026-03-02T14:30Z
  --speed <times>  How many times as fast the time goes there, at most 600
  --help           Shows this
`

const { values } = parseArgs({
    options: {
        port: { type: 'string', default: '8898' },
        from: { type: 'string' },
        speed: { type: 'string' },
        help: { type: 'boolean', default: false },
    },
})
if (values.help) {
    console.log(HELP)
} else {
    const { url, token } = await startMock({
        port: Number(values.port),
        ...((values.from ?? values.speed) !== undefined && {
            market: {
                ...(values.from && { from: values.from }),
                ...(values.speed && { speed: Number(values.speed) }),
            },
        }),
    })
    console.log(`A pretend TradersPost API is at ${url}

  The base URL for the SDK   ${url}
  A token to sign in with    ${token}

Its accounts, prices and orders are invented, and gone when it stops. Stop it with Ctrl+C.`)
}
