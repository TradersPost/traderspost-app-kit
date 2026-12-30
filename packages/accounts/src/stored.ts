// Lists that somebody made here, as a watchlist: in this browser only, and the same in all tabs of the app.

function storage(): Storage | null {
    try {
        return globalThis.localStorage ?? null
    } catch {
        // The browser does not allow it.
        return null
    }
}

/** What is kept under `key`, or null when there is nothing. Look at it before you use it: it can be of an older version of the app. */
export function readStored(key: string): unknown {
    try {
        return JSON.parse(storage()?.getItem(key) ?? 'null')
    } catch {
        return null
    }
}

export function store(key: string, value: unknown): void {
    try {
        storage()?.setItem(key, JSON.stringify(value))
    } catch (error) {
        // It is full. It works until the page is closed.
        console.warn(error)
    }
}

/** Calls `listener` when another tab changed it. Gives how to stop that. */
export function onStored(key: string, listener: () => void): () => void {
    const changed = (event: StorageEvent) => {
        if (event.key === key) {
            listener()
        }
    }
    globalThis.addEventListener?.('storage', changed as EventListener)

    return () =>
        globalThis.removeEventListener?.('storage', changed as EventListener)
}
