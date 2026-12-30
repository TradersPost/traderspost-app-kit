#!/usr/bin/env node
// `npx @traderspost/create-app my-app` makes an app, and `--guide` adds only the guide for agents to one that is there.
import { basename, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { addGuide, createApp, GUIDE } from './create.ts'

const HELP = `Creates a trading app on TradersPost, for you and your AI coding agent to build on.

  create-app <folder>   Makes a whole app in a new folder
  create-app --guide    Adds only the guide for agents, to the app in this folder
  create-app --help     Shows this
`

const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
        guide: { type: 'boolean', default: false },
        help: { type: 'boolean', default: false },
    },
})
const [folder] = positionals

try {
    if (values.guide) {
        addGuide(process.cwd())
        console.log(`The guide is in ${GUIDE}. Add this line to the AGENTS.md or CLAUDE.md of your app:

  For anything about trading accounts, charts or orders, read ${GUIDE} first.
`)
    } else if (values.help || folder === undefined) {
        console.log(HELP)
        process.exitCode = values.help ? 0 : 1
    } else {
        const app = resolve(folder)
        createApp(app)
        console.log(`Your app is in ${app}

  cd ${/\s/.test(folder) ? `"${folder}"` : folder}
  npm install
  npm run demo

It runs on invented accounts, so you need none of your own. Then open the folder in your AI coding agent and say what ${basename(app)} should do.
`)
    }
} catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
}
