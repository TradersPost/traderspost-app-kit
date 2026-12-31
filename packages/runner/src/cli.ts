#!/usr/bin/env node
// `npx traderspost-run averages.ts --symbol AAPL --timeframe 5m` runs a strategy on live bars, on a computer that stays on.
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import {
    accountsOf,
    type Instrument,
    LiveStream,
    type Timeframe,
} from '@traderspost/accounts'
import { plural } from '@traderspost/accounts/text'
import type { InputValue, Settings, Strategy } from '@traderspost/engine'
import { TradersPostClient } from '@traderspost/sdk'
import { LENGTHS } from './bars.ts'
import { Forward } from './forward.ts'
import { MemoryJournal } from './journal.ts'
import { FileJournal } from './node.ts'
import { FORWARD_TEXT, forwardText, sentText, testProblemText } from './text.ts'

const HELP = `Runs a strategy on live bars, and sends its trades to a strategy at TradersPost.

  traderspost-run <strategy.ts> --symbol <symbol> --timeframe <timeframe>

  --symbol <symbol>        What is traded, as AAPL
  --asset-class <class>    us_equity (the default), crypto, forex or futures
  --timeframe <timeframe>  ${Object.keys(LENGTHS).join(', ')}
  --session <session>      The hours of a stock: regular (the default) or extended
  --account <id>           The account whose broker has the bars. Futures need one
  --input <name>=<value>   An input of the strategy. Can be given more than once
  --capital <amount>       What the simulation starts with
  --quantity <number>      How much an entry buys, when the strategy does not say so
  --send-to <id>           The strategy at TradersPost that gets the signals. Without it nothing is sent
  --allow-live             Lets it trade with real money
  --journal <file>         Remembers the run, to go on where it was after a restart
  --exit-on-stop           Closes what is open when it is stopped
  --help                   Shows this

The token of TradersPost is read from TRADERSPOST_TOKEN. TRADERSPOST_BASE_URL is for a test server.
`

/** What was asked for does not work, and a person can change it. */
class UsageError extends Error {}

const { values, positionals } = (() => {
    try {
        return parseArgs({
            allowPositionals: true,
            options: {
                symbol: { type: 'string' },
                'asset-class': { type: 'string', default: 'us_equity' },
                timeframe: { type: 'string' },
                session: { type: 'string', default: 'regular' },
                account: { type: 'string' },
                input: { type: 'string', multiple: true, default: [] },
                capital: { type: 'string' },
                quantity: { type: 'string' },
                'send-to': { type: 'string' },
                'allow-live': { type: 'boolean', default: false },
                journal: { type: 'string' },
                'exit-on-stop': { type: 'boolean', default: false },
                help: { type: 'boolean', default: false },
            },
        })
    } catch (error) {
        console.error(testProblemText(error))
        process.exit(2)
    }
})()

const say = (text: string) =>
    console.log(`${new Date().toISOString().slice(0, 19)}Z  ${text}`)

function numberOf(name: string, text: string): number {
    const value = Number(text)
    if (text.trim() === '' || !Number.isFinite(value)) {
        throw new UsageError(`--${name} has to be a number.`)
    }

    return value
}

function oneOf<Name extends string>(
    name: string,
    value: string | undefined,
    all: readonly Name[],
): Name {
    const found = all.find(one => one === value)
    if (found === undefined) {
        throw new UsageError(`--${name} has to be one of ${all.join(', ')}.`)
    }

    return found
}

async function strategyIn(file: string): Promise<Strategy> {
    const { default: strategy } = (await import(
        pathToFileURL(resolve(file)).href
    )) as { default?: Strategy }
    if (typeof strategy?.start !== 'function') {
        throw new UsageError(
            `${file} has no strategy. Export one with \`export default defineStrategy({…})\`.`,
        )
    }

    return strategy
}

/** The inputs as they were typed, in the kind each one is. */
function inputsOf(
    { inputs = {} }: Strategy,
    typed: string[],
): Record<string, InputValue> {
    return Object.fromEntries(
        typed.map(one => {
            const [name = '', ...rest] = one.split('=')
            const text = rest.join('=')
            const input = inputs[name]
            if (input === undefined) {
                throw new UsageError(
                    `The strategy has no input "${name}". It has ${Object.keys(inputs).join(', ') || 'none'}.`,
                )
            }

            return [
                name,
                input.kind === 'number'
                    ? numberOf(`input ${name}`, text)
                    : input.kind === 'switch'
                      ? oneOf(`input ${name}`, text, ['true', 'false']) ===
                        'true'
                      : text,
            ]
        }),
    )
}

async function run(file: string, symbol: string): Promise<void> {
    const strategy = await strategyIn(file)
    const timeframe = oneOf(
        'timeframe',
        values.timeframe,
        Object.keys(LENGTHS) as Timeframe[],
    )
    const ticker: Instrument = {
        symbol,
        assetClass: oneOf('asset-class', values['asset-class'], [
            'us_equity',
            'crypto',
            'forex',
            'futures',
        ]),
        about: '',
    }
    const settings: Partial<Settings> = {
        ...(values.capital !== undefined && {
            capital: numberOf('capital', values.capital),
        }),
        ...(values.quantity !== undefined && {
            size: { quantity: numberOf('quantity', values.quantity) },
        }),
    }
    const client = TradersPostClient.fromEnv()
    const elsewhere = process.env.TRADERSPOST_BASE_URL
    if (elsewhere) {
        say(`This is not the real TradersPost, but ${elsewhere}.`)
    }
    const live = new LiveStream(client)
    await live.open()
    const accounts =
        values.account === undefined ? [] : await accountsOf(client, live, [])
    const account = accounts.find(({ id }) => id === values.account) ?? null
    if (values.account !== undefined && account === null) {
        throw new UsageError(
            `There is no such account. There is ${accounts.map(({ id, label }) => `${label} (${id})`).join(', ')}.`,
        )
    }
    const forward = new Forward(
        client,
        live,
        {
            strategy,
            ticker,
            account,
            timeframe,
            session: oneOf('session', values.session, ['regular', 'extended']),
            inputs: inputsOf(strategy, values.input),
            settings,
            sendTo: values['send-to'] ?? null,
            allowLive: values['allow-live'],
        },
        {
            journal:
                values.journal === undefined
                    ? new MemoryJournal()
                    : new FileJournal(values.journal),
        },
    )
    say(FORWARD_TEXT)
    follow(forward)
}

/** Says what changes, and ends with the program. */
function follow(forward: Forward): void {
    let told = ''
    let fills = 0
    const signals = new Map<number, string>()
    let isNew = true
    const end = async (code: number) => {
        // A second signal ends it at once.
        process.exitCode = code
        await forward.stop({ isGettingOut: values['exit-on-stop'] })
        if (forward.isIn) {
            say(
                'A position is still open at TradersPost, and nobody watches its stop now.',
            )
        }
        process.exit(code)
    }
    forward.onChange(() => {
        const text = forwardText(forward)
        if (text !== told) {
            told = text
            say(text)
            if (forward.state === 'running' && forward.link === 'live') {
                sayTarget(forward)
            }
        }
        // Without signals the fills are all there is to see.
        if (forward.plan.sendTo === null) {
            const all = forward.result?.fills ?? []
            for (const { side, quantity, price, id } of all.slice(fills)) {
                say(`${side} ${quantity} at ${price}, "${id}" (simulated)`)
            }
            fills = all.length
        }
        if (forward.state === 'running' && isNew) {
            isNew = false
            fills = forward.result?.fills.length ?? 0
            if (forward.signals.length > 0) {
                say(
                    `Goes on after ${plural(forward.signals.length, 'signal')}.`,
                )
            }
            for (const signal of forward.signals) {
                // What is not clear is said again.
                if (signal.state !== 'unclear') {
                    signals.set(signal.number, sentText(signal))
                }
            }
        }
        for (const signal of forward.signals) {
            const line = sentText(signal)
            if (signals.get(signal.number) !== line) {
                signals.set(signal.number, line)
                say(line)
            }
        }
        if (forward.state === 'failed' || forward.link === 'elsewhere') {
            end(1)
        }
    })
    for (const name of ['SIGINT', 'SIGTERM'] as const) {
        process.once(name, () => end(0))
    }
}

function sayTarget({ subscriptions }: Forward): void {
    if (subscriptions === 0) {
        say(
            'No subscription of the strategy trades by itself. A person has to approve each trade.',
        )
    } else if (subscriptions === null) {
        say('Only simulating. Nothing is sent.')
    }
}

const [file] = positionals
if (values.help || file === undefined || values.symbol === undefined) {
    console.log(HELP)
    process.exitCode = values.help ? 0 : 2
} else {
    try {
        await run(file, values.symbol)
    } catch (error) {
        console.error(testProblemText(error))
        process.exit(error instanceof UsageError ? 2 : 1)
    }
}
