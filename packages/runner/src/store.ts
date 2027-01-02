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
        const bars = await this.#bars('readonly')
        const kept: KeptBars | undefined = bars && (await done(bars.get(key)))

        return kept ?? null
    }

    async write(key: string, kept: KeptBars): Promise<void> {
        const bars = await this.#bars('readwrite')
        await (bars && done(bars.put(kept, key)))
    }

    async remove(key: string): Promise<void> {
        const bars = await this.#bars('readwrite')
        await (bars && done(bars.delete(key)))
    }

    /** After this it keeps nothing anymore, as a test that still runs could write once more. Make a new one for the next sign-in. */
    async clear(): Promise<void> {
        const bars = await this.#bars('readwrite')
        if (bars !== null) {
            await done(bars.clear())
            await done(bars.transaction.objectStore(OWNER).delete(OWNER))
        }
    }

    /** Null when they are not of this person anymore: somebody else can have signed in, in another tab too. */
    async #bars(mode: IDBTransactionMode): Promise<IDBObjectStore | null> {
        this.#opened ??= this.#open()
        const both = (await this.#opened).transaction([BARS, OWNER], mode)
        const owner = await done(both.objectStore(OWNER).get(OWNER))

        return owner === this.#owner ? both.objectStore(BARS) : null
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
