// What hardly ever changes is kept in the browser for a while, so that not every page load asks for it again.

const HOUR = 3_600_000

/** What is kept, and for how long. Never what somebody has, trades or is worth, and no price. */
const KEPT: [path: RegExp, time: number][] = [
    // What a broker can do.
    [/\/v1\/brokers\/[^/]+\/capabilities$/, 12 * HOUR],
    // What a symbol is. The current contract of a future changes every few months.
    [/\/v1\/tickers$/, 12 * HOUR],
    // They change with the day.
    [/\/options\/expirations$/, HOUR],
    // Those nearest the price, which moves.
    [/\/options\/strikes$/, HOUR / 12],
]
const MOST = 200
const PREFIX = 'traderspost-kept '

interface Kept {
    until: number
    body: string
}

/** Null where there is none, as in Node, or where the browser does not allow it. */
function storage(): Storage | null {
    try {
        return globalThis.localStorage ?? null
    } catch {
        return null
    }
}

function read(store: Storage, key: string): Kept | null {
    try {
        return JSON.parse(store.getItem(key) ?? 'null')
    } catch {
        return null
    }
}

/** How long the answer of an address is kept, or 0 for what is always asked for. */
const timeOf = (url: string): number => {
    const path = url.replace(/[?#].*/, '')

    return KEPT.find(([kept]) => kept.test(path))?.[1] ?? 0
}

/** The answer that is kept, or null when it has to be asked for. */
export function keptAnswer(url: string): Response | null {
    const store = timeOf(url) === 0 ? null : storage()
    const kept = store === null ? null : read(store, PREFIX + url)

    return kept !== null && kept.until > Date.now()
        ? new Response(kept.body, {
              headers: { 'Content-Type': 'application/json' },
          })
        : null
}

/** Keeps an answer, when it is of the kind that is kept. */
export async function keepAnswer(
    url: string,
    response: Response,
): Promise<void> {
    const time = timeOf(url)
    const store = time === 0 || response.status !== 200 ? null : storage()
    if (store === null) {
        return
    }
    try {
        const body = await response.clone().text()
        const { data } = JSON.parse(body)
        // What is not there yet can be soon.
        if (Array.isArray(data) && data.length === 0) {
            return
        }
        makeRoom(store)
        const kept: Kept = { until: Date.now() + time, body }
        store.setItem(PREFIX + url, JSON.stringify(kept))
    } catch {
        // It is full, or the answer is not what it should be. It is asked for again then.
    }
}

/** Drops what is too old, and then what would be soonest. */
function makeRoom(store: Storage): void {
    const all = Object.keys(store)
        .filter(key => key.startsWith(PREFIX))
        .map(key => ({ key, until: read(store, key)?.until ?? 0 }))
        .sort((a, b) => b.until - a.until)
    for (const [at, { key, until }] of all.entries()) {
        if (until <= Date.now() || at >= MOST - 1) {
            store.removeItem(key)
        }
    }
}
