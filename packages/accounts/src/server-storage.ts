import type { AppStorage } from './stored.ts'

/** Several changes close together are one request. */
const WAIT_MS = 500
const LONGEST_WAIT_MS = 60_000

export interface ServerStorageOptions {
    /** Reads everything your server keeps for the person who is signed in, by its key. */
    load: () => Promise<Record<string, unknown>>
    /** Keeps one value under its key. It is tried again later when this fails. */
    save: (key: string, value: unknown) => Promise<unknown>
    /** Something could not be saved yet. */
    onError?: (error: unknown) => void
}

/** What the app remembers, on a server of your own. Everything is read once, and each change is sent a moment after it was made. */
export class ServerStorage implements AppStorage {
    #values: Map<string, unknown>
    #save: ServerStorageOptions['save']
    #onError: (error: unknown) => void
    #listeners = new Map<string, Set<() => void>>()
    #unsaved = new Set<string>()
    #sending = new Map<string, Promise<void>>()
    #timer: ReturnType<typeof setTimeout> | undefined
    #failures = 0
    /** The page can be closed or put away any time after this. */
    #left = () => {
        if (document.visibilityState === 'hidden') {
            this.flush()
        }
    }

    constructor(
        values: Record<string, unknown>,
        {
            save,
            onError = console.warn,
        }: Pick<ServerStorageOptions, 'save' | 'onError'>,
    ) {
        this.#values = new Map(Object.entries(values))
        this.#save = save
        this.#onError = onError
        globalThis.document?.addEventListener('visibilitychange', this.#left)
    }

    read(key: string): unknown {
        return this.#values.get(key) ?? null
    }

    write(key: string, value: unknown): void {
        if (JSON.stringify(value) === JSON.stringify(this.read(key))) {
            return
        }
        this.#values.set(key, value)
        this.#unsaved.add(key)
        this.#sendIn(WAIT_MS)
    }

    onChange(key: string, listener: () => void): () => void {
        const listeners = this.#listeners.get(key) ?? new Set()
        this.#listeners.set(key, listeners.add(listener))

        return () => listeners.delete(listener)
    }

    /** Your server says that another device changed something. What was changed here and is not saved yet stays. */
    receive(key: string, value: unknown): void {
        if (
            this.#unsaved.has(key) ||
            this.#sending.has(key) ||
            JSON.stringify(value) === JSON.stringify(this.read(key))
        ) {
            return
        }
        this.#values.set(key, value)
        for (const listener of this.#listeners.get(key) ?? []) {
            listener()
        }
    }

    /** Sends what is not saved yet, as before the person signs out. */
    async flush(): Promise<void> {
        clearTimeout(this.#timer)
        this.#timer = undefined
        for (const key of [...this.#unsaved]) {
            // One at a time for each key, so that an older value never comes last.
            if (!this.#sending.has(key)) {
                this.#sending.set(key, this.#send(key))
            }
        }
        await Promise.all(this.#sending.values())
    }

    /** Sends the rest and stops, for when the person signs out. */
    async close(): Promise<void> {
        globalThis.document?.removeEventListener('visibilitychange', this.#left)
        await this.flush()
        clearTimeout(this.#timer)
    }

    #sendIn(wait: number): void {
        this.#timer ??= setTimeout(() => this.flush(), wait)
    }

    async #send(key: string): Promise<void> {
        this.#unsaved.delete(key)
        try {
            await this.#save(key, this.read(key))
            this.#failures = 0
        } catch (error) {
            this.#unsaved.add(key)
            this.#failures++
            this.#onError(error)
        }
        this.#sending.delete(key)
        if (this.#unsaved.size > 0) {
            this.#sendIn(
                Math.min(WAIT_MS * 2 ** this.#failures, LONGEST_WAIT_MS),
            )
        }
    }
}

/** Reads what your server keeps for the person. Hand the result to `setStorage`. */
export const openServerStorage = async ({
    load,
    ...rest
}: ServerStorageOptions): Promise<ServerStorage> =>
    new ServerStorage(await load(), rest)
