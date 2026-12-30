#!/usr/bin/env node
// Runs the mock by itself: `npx @traderspost/mock`.
import { parseArgs } from 'node:util'
import { startMock } from './server.ts'

const HELP = `A pretend TradersPost API with invented accounts, prices and orders. Nothing in it is real, and all of it is gone when it stops.

  --port <number>  The port, 8898 when it is left out. 0 takes one that is free
  --help           Shows this
`

const { values } = parseArgs({
    options: {
        port: { type: 'string', default: '8898' },
        help: { type: 'boolean', default: false },
    },
})
if (values.help) {
    console.log(HELP)
} else {
    const { url, token } = await startMock({ port: Number(values.port) })
    console.log(`A pretend TradersPost API is at ${url}

  The base URL for the SDK   ${url}
  A token to sign in with    ${token}

Its accounts, prices and orders are invented, and gone when it stops. Stop it with Ctrl+C.`)
}
