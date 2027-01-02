// How long it takes from a price that reaches the program to the order that leaves it: `npm run bench:live`. Nothing here is real: the prices are made
// up, and a server on this computer takes the signals. What the way to TradersPost and its broker takes is not in it.
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { loadavg, tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as later } from 'node:timers/promises'
import {
    isMainThread,
    parentPort,
    Worker,
    workerData,
} from 'node:worker_threads'
import type { Link, LiveSource } from '@traderspost/accounts'
import { defineStrategy } from '@traderspost/engine'
import { startMock } from '@traderspost/mock'
import { Forward, type Journal } from '@traderspost/runner'
import { FileJournal } from '@traderspost/runner/node'
import { createClient, type StreamBar } from '@traderspost/sdk'

const MINUTE = 60_000
const TIMES = 200
/** The same clock in every thread, in milliseconds. */
const now = () => Number(process.hrtime.bigint()) / 1e6

interface Arrived {
    at: number
    connections: number
}

/** What the stand-in of TradersPost says to each kind of question. */
interface Answers {
    bars: string
    preview: string
    signal: string
}

/** Asks the mock once, as it takes longer to answer than what is measured here. */
async function answers(): Promise<Answers> {
    const mock = await startMock()
    const ask = async (path: string, body?: object): Promise<string> => {
        const response = await fetch(`${mock.url}/v1${path}`, {
            method: body === undefined ? 'GET' : 'POST',
            headers: {
                authorization: `Bearer ${mock.token}`,
                'content-type': 'application/json',
                ...(body && { 'idempotency-key': path }),
            },
            ...(body && { body: JSON.stringify(body) }),
        })

        return response.text()
    }
    const { data } = JSON.parse(await ask('/strategies')) as {
        data: { id: string }[]
    }
    const body = {
        strategy_id: data[0]?.id,
        payload: { ticker: 'AAPL', action: 'buy', quantity: '1' },
    }
    const all = {
        bars: await ask(
            '/market-data/traderspost/bars?symbol=AAPL&asset_class=us_equity&timeframe=1m&limit=300',
        ),
        preview: await ask('/signals?dry_run=true', body),
        signal: await ask('/signals', body),
    }
    await mock.close()

    return all
}

/** A server of its own, so that its work is not counted. */
function serve({ bars, preview, signal }: Answers): void {
    let connections = 0
    const server = createServer((request, response) => {
        const at = now()
        const path = request.url ?? ''
        const isSignal = request.method === 'POST' && !path.includes('dry_run')
        if (isSignal) {
            parentPort?.postMessage({ at, connections })
        }
        request.resume().on('end', () => {
            response.setHeader('content-type', 'application/json')
            response.end(
                isSignal
                    ? signal
                    : path.includes('dry_run')
                      ? preview
                      : path.includes('bars')
                        ? bars
                        : '{"data":[],"pagination":{"limit":20,"has_more":false,"next_cursor":null}}',
            )
        })
    })
    server.on('connection', () => {
        connections += 1
    })
    server.listen(0, '127.0.0.1', () =>
        parentPort?.postMessage((server.address() as AddressInfo).port),
    )
}

/** In at the next price after each bar, and out at the one after that. */
const strategy = defineStrategy({
    name: 'Every bar',
    start: desk => () => {
        if (desk.position.side === null) {
            desk.orders.enter('long')
        } else {
            desk.orders.close()
        }
    },
})

/** What the steps of one signal took. */
interface Took {
    decided: number
    kept: number
    left: number
    all: number
}

async function measure(
    title: string,
    said: Answers,
    {
        journal,
        pause = 2,
        times = TIMES,
    }: {
        journal: Journal
        pause?: number
        times?: number
    },
): Promise<void> {
    const server = new Worker(new URL(import.meta.url), {
        workerData: said,
    })
    const port = await new Promise<number>(resolve =>
        server.once('message', resolve),
    )
    let arrive: (one: Arrived) => void = () => {}
    server.on('message', (one: Arrived) => arrive(one))

    let heard = 0
    let asked = 0
    let kept = 0
    const watched: Journal = {
        read: () => journal.read(),
        add: async entry => {
            const isSignal = entry.type === 'step' && entry.signals.length > 0
            if (isSignal) {
                asked = now()
            }
            await journal.add(entry)
            if (isSignal) {
                kept = now()
            }
        },
        ...(journal.addSoon && {
            addSoon: entry => journal.addSoon?.(entry),
        }),
        close: async () => journal.close?.(),
    }
    let onBar: (bar: StreamBar) => void = () => {}
    const live = {
        charting: new Set<string>(),
        bars: (
            _feed: unknown,
            _asked: unknown,
            take: typeof onBar,
            onLink: (link: Link) => void,
        ) => {
            onBar = take
            onLink('live')

            return () => {}
        },
    } as unknown as LiveSource
    const client = createClient({
        baseUrl: `http://127.0.0.1:${port}`,
        token: 'made-up',
    })
    const forward = new Forward(
        client,
        live,
        {
            strategy,
            ticker: { symbol: 'TEST', assetClass: 'crypto', about: '' },
            account: null,
            timeframe: '1m',
            session: 'regular',
            inputs: {},
            settings: {},
            sendTo: 'x',
        },
        { journal: watched },
    )
    // As an app does, which shows it after each change.
    forward.onChange(() => forward.result)
    while (forward.state !== 'running') {
        if (forward.state === 'failed') {
            throw forward.error
        }
        await later(5)
    }
    await later(50)

    const took: Took[] = []
    let connections = 0
    let first = 0
    let time = Date.now() - (Date.now() % MINUTE)
    const say = (price: number, closed: boolean) =>
        onBar({
            time: new Date(time),
            open: String(price),
            high: String(price),
            low: String(price),
            close: String(price),
            volume: '1',
            closed,
        } as StreamBar)
    for (let index = 0; index < times; index += 1) {
        say(100 + (index % 7), true)
        time += MINUTE
        await later(pause)
        const arrived = new Promise<Arrived>(resolve => {
            arrive = resolve
        })
        heard = now()
        say(100 + (index % 5), false)
        const one = await arrived
        if (index === 0) {
            first = one.connections
        }
        connections = one.connections
        // The first ones are of a program that is not warm yet.
        if (index >= Math.min(20, times / 4)) {
            took.push({
                decided: asked - heard,
                kept: kept - asked,
                left: one.at - kept,
                all: one.at - heard,
            })
        }
        await later(pause)
    }
    await forward.stop()
    await server.terminate()

    const row = (name: string, of: (one: Took) => number) => {
        const all = took.map(of).sort((a, b) => a - b)
        const at = (part: number) =>
            (all[Math.floor(part * (all.length - 1))] ?? 0)
                .toFixed(3)
                .padStart(9)
        console.log(`  ${name.padEnd(46)}${at(0.5)}${at(0.95)}${at(1)}`)
    }
    console.log(
        `\n${title}${' '.repeat(Math.max(1, 48 - title.length))}   middle      95%    worst`,
    )
    row('the price is heard, the strategy decides', ({ decided }) => decided)
    row('it is written down', ({ kept }) => kept)
    row('the signal leaves and is at the server', ({ left }) => left)
    row('all', ({ all }) => all)
    console.log(`  ${connections - first} new connections for ${times} signals`)
}

if (isMainThread) {
    const folder = mkdtempSync(join(tmpdir(), 'bench-'))
    console.log(
        `Node ${process.version}, load ${loadavg()[0]?.toFixed(1)}, in milliseconds`,
    )
    const { MemoryJournal } = await import('@traderspost/runner')
    const said = await answers()
    await measure('Without a file', said, { journal: new MemoryJournal() })
    await measure('With a journal in a file', said, {
        journal: new FileJournal(join(folder, 'a.jsonl')),
    })
    await measure('The next bar right after the last one', said, {
        journal: new FileJournal(join(folder, 'b.jsonl')),
        pause: 0,
    })
    // Node closes a connection after four. While there is a position it is kept open, so only an entry may need a new one here. With real bars it is opened
    // before a bar ends.
    await measure('After five quiet seconds', said, {
        journal: new FileJournal(join(folder, 'c.jsonl')),
        pause: 2_500,
        times: 6,
    })
    rmSync(folder, { recursive: true })
    process.exit()
} else {
    serve(workerData as Answers)
}
