// What an app remembers for a person: a watchlist, price alerts, what is on the chart. In this browser, unless the app has a place of its own.

/** Where it is kept. Reading is at once, so a storage that is far away reads all of it first, as `openServerStorage` does. */
export interface AppStorage {
    /** What is kept under `key`, or null when there is nothing. */
    read(key: string): unknown
    write(key: string, value: unknown): void
    /** Calls `listener` when it was changed somewhere else, as in another tab. Gives how to stop that. */
    onChange(key: string, listener: () => void): () => void
}

function browser(): Storage | null {
    try {
        return globalThis.localStorage ?? null
    } catch {
        // The browser does not allow it.
        return null
    }
}

/** This browser, the same in all tabs of the app. */
export const browserStorage: AppStorage = {
    read: key => {
        try {
            return JSON.parse(browser()?.getItem(key) ?? 'null')
        } catch {
            return null
        }
    },
    write: (key, value) => {
        try {
            browser()?.setItem(key, JSON.stringify(value))
        } catch (error) {
            // It is full. It works until the page is closed.
            console.warn(error)
        }
    },
    onChange: (key, listener) => {
        const changed = (event: StorageEvent) => {
            if (event.key === key) {
                listener()
            }
        }
        globalThis.addEventListener?.('storage', changed as EventListener)

        return () =>
            globalThis.removeEventListener?.(
                'storage',
                changed as EventListener,
            )
    },
}

let current = browserStorage
const listening = new Set<{
    key: string
    listener: () => void
    stop: () => void
}>()

/**
 * Keeps everything in `storage` from now on, instead of in this browser. What is on the page reads its own again, and a chart when it is
 * drawn the next time: call it before that. The tokens of the sign-in are not part of it: those stay in the browser.
 */
export function setStorage(storage: AppStorage): void {
    current = storage
    for (const one of listening) {
        one.stop()
        one.stop = storage.onChange(one.key, one.listener)
    }
    for (const { listener } of [...listening]) {
        listener()
    }
}

/** What is kept under `key`, or null when there is nothing. Look at it before you use it: it can be of an older version of the app. */
export const readStored = (key: string): unknown => current.read(key)

/** Keeps `value`, which has to be something JSON can say. */
export const writeStored = (key: string, value: unknown): void =>
    current.write(key, value)

/** Calls `listener` when another tab or another device changed it, or the app keeps it somewhere else. Gives how to stop that. */
export function onStored(key: string, listener: () => void): () => void {
    const one = { key, listener, stop: current.onChange(key, listener) }
    listening.add(one)

    return () => {
        one.stop()
        listening.delete(one)
    }
}
