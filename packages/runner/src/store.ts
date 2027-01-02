// Bars that stay for the next time. They belong to the person who read them, and to nobody else.
import type { PackedBars } from '@traderspost/engine'

/** Bars of one symbol and timeframe, without a gap. */
export interface KeptBars {
    bars: PackedBars
    /** From this moment on they are known. */
    from: number
    /** Whether nobody has older ones. */
    isFirst: boolean
    /** When the first of them were read. */
    readAt: number
}

/** Where they stay. What it gives back is compared with TradersPost before it is used. */
export interface BarStore {
    read(key: string): Promise<KeptBars | null>
    write(key: string, kept: KeptBars): Promise<void>
    remove(key: string): Promise<void>
    /** All of them, for somebody who signs out. */
    clear(): Promise<void>
}

const NAME = 'traderspost-bars'
const BARS = 'bars'
const OWNER = 'owner'

const done = <T>(request: IDBRequest<T>): Promise<T> =>
    new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
    })

/** Keeps them in the browser, for one person. When another one comes, those of the person before are deleted. */
export class PageBars implements BarStore {
    #owner: string
    #opened: Promise<IDBDatabase> | null = null

    constructor(
        /** Who is signed in, as an id that stays the same. */
        owner: string,
    ) {
        this.#owner = owner
    }

    async read(key: string): Promise<KeptBars | null> {
        const store = await this.#store('readonly')
        const kept: KeptBars | undefined = await done(store.get(key))

        return kept ?? null
    }

    async write(key: string, kept: KeptBars): Promise<void> {
        const store = await this.#store('readwrite')
        await done(store.put(kept, key))
    }

    async remove(key: string): Promise<void> {
        const store = await this.#store('readwrite')
        await done(store.delete(key))
    }

    async clear(): Promise<void> {
        const store = await this.#store('readwrite')
        await done(store.clear())
    }

    async #store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
        this.#opened ??= this.#open()
        const database = await this.#opened

        return database.transaction(BARS, mode).objectStore(BARS)
    }

    async #open(): Promise<IDBDatabase> {
        const request = indexedDB.open(NAME, 1)
        request.onupgradeneeded = () => {
            request.result.createObjectStore(BARS)
            request.result.createObjectStore(OWNER)
        }
        const database = await done(request)
        const both = database.transaction([BARS, OWNER], 'readwrite')
        const owner = both.objectStore(OWNER)
        if ((await done(owner.get(OWNER))) !== this.#owner) {
            both.objectStore(BARS).clear()
            await done(owner.put(this.#owner, OWNER))
        }

        return database
    }
}
