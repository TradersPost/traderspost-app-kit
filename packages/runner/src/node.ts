// For a program on a server.
import { createHash, randomUUID } from 'node:crypto'
import * as files from 'node:fs'
import {
    mkdir,
    open,
    readdir,
    readFile,
    rename,
    rm,
    writeFile,
} from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { deserialize, serialize } from 'node:v8'
import type { Entry, Journal } from './journal.ts'
import type { BarStore, KeptBars } from './store.ts'

/** Another program writes to the same journal. Both would send the same signals. */
export class InUseError extends Error {}

const isRunning = (process_: number): boolean => {
    try {
        process.kill(process_, 0)

        return true
    } catch (error) {
        // It is there, but belongs to somebody else.
        return (error as NodeJS.ErrnoException).code === 'EPERM'
    }
}

const isMissing = (error: unknown): boolean =>
    (error as NodeJS.ErrnoException).code === 'ENOENT'

// By number and not by `FileHandle`, which ends the program when nobody closes it.
const openFile = promisify(files.open)
const appendTo = promisify(files.appendFile)
const syncFile = promisify(files.fdatasync)
const closeFile = promisify(files.close)

/** How long an entry that nothing waits for may wait for the next one, in milliseconds. */
const SOON = 20

/** A journal in a file, one entry on each line. Only one program can have it at a time. */
export class FileJournal implements Journal {
    #path: string
    #lock: string
    /** It stays open, as opening it takes as long as writing to it. */
    #file: Promise<number> | null = null
    /** The lines that are not written yet. */
    #lines: string[] = []
    /** Until all of them so far are on the disk. After a failure it stays failed, as the next line would come after a hole. */
    #written: Promise<void> = Promise.resolve()
    /** The write that did not begin yet and takes all lines there are by then. */
    #next: Promise<void> | null = null
    #timer: ReturnType<typeof setTimeout> | undefined
    /** For those who added something for later. */
    #soon: PromiseWithResolvers<void> | null = null

    constructor(path: string) {
        this.#path = path
        this.#lock = `${path}.lock`
    }

    async read(): Promise<Entry[]> {
        await this.#take()
        const text = await readFile(this.#path, 'utf8').catch(
            (error: unknown) => {
                if (isMissing(error)) {
                    return ''
                }
                throw error
            },
        )
        const lines = text.split('\n')
        // The program can stop in the middle of the last line. What it was about was not sent yet.
        const torn = lines.pop() ?? ''
        if (torn !== '') {
            const file = await open(this.#path, 'r+')
            await file.truncate(
                Buffer.byteLength(text) - Buffer.byteLength(torn),
            )
            await file.close()
        }

        return lines.map(line => JSON.parse(line) as Entry)
    }

    /** Done when it is on the disk, and not only on its way there: it has to outlast a power cut. */
    add(entry: Entry): Promise<void> {
        this.#lines.push(`${JSON.stringify(entry)}\n`)

        return this.#write()
    }

    addSoon(entry: Entry): Promise<void> {
        this.#lines.push(`${JSON.stringify(entry)}\n`)
        if (this.#soon === null) {
            this.#soon = Promise.withResolvers()
            // Whoever waits for it is told.
            this.#soon.promise.catch(() => {})
            this.#timer = setTimeout(() => this.#write(), SOON)
        }

        return this.#soon.promise
    }

    async close(): Promise<void> {
        try {
            await this.#write()
        } finally {
            const file = (await this.#file?.catch(() => null)) ?? null
            this.#file = null
            if (file !== null) {
                await closeFile(file)
            }
            await rm(this.#lock, { force: true })
        }
    }

    /** One write after the other. Those that come while one is on its way go together in the next. */
    #write(): Promise<void> {
        const next = this.#next ?? this.#begin()
        clearTimeout(this.#timer)
        this.#soon?.resolve(next)
        this.#soon = null

        return next
    }

    #begin(): Promise<void> {
        const next = this.#written.then(async () => {
            this.#next = null
            const text = this.#lines.splice(0).join('')
            if (text === '') {
                return
            }
            this.#file ??= openFile(this.#path, 'a')
            const file = await this.#file
            await appendTo(file, text)
            await syncFile(file)
        })
        this.#next = next
        this.#written = next
        // Whoever waits for it is told.
        next.catch(() => {})

        return next
    }

    async #take(): Promise<void> {
        try {
            const file = await open(this.#lock, 'wx')
            await file.write(String(process.pid))
            await file.close()
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
                throw error
            }
            const holder = Number(await readFile(this.#lock, 'utf8'))
            if (holder !== process.pid && isRunning(holder)) {
                throw new InUseError(
                    `Another program already runs with ${this.#path}.`,
                )
            }
            // The one that had it is gone without giving it back.
            await rm(this.#lock, { force: true })
            await this.#take()
        }
    }
}

/** Keeps bars in a folder that only you can read. They are for the person whose token read them: give each one a folder. */
export class FileBars implements BarStore {
    #folder: string

    constructor(folder: string) {
        this.#folder = folder
    }

    async read(key: string): Promise<KeptBars | null> {
        try {
            return deserialize(await readFile(this.#pathOf(key)))
        } catch (error) {
            if (isMissing(error)) {
                return null
            }
            throw error
        }
    }

    async write(key: string, kept: KeptBars): Promise<void> {
        const path = this.#pathOf(key)
        // Another one can write the same bars right now.
        const draft = `${path}.${randomUUID()}`
        await mkdir(this.#folder, { recursive: true, mode: 0o700 })
        try {
            await writeFile(draft, serialize(kept), { mode: 0o600 })
            // At once, so that nobody reads half of it.
            await rename(draft, path)
        } catch (error) {
            await rm(draft, { force: true })
            throw error
        }
    }

    async remove(key: string): Promise<void> {
        await rm(this.#pathOf(key), { force: true })
    }

    async clear(): Promise<void> {
        const names = await readdir(this.#folder).catch((error: unknown) => {
            if (isMissing(error)) {
                return []
            }
            throw error
        })
        await Promise.all(
            names
                .filter(name => name.includes('.bars'))
                .map(name => rm(join(this.#folder, name), { force: true })),
        )
    }

    #pathOf(key: string): string {
        const name = createHash('sha256').update(key).digest('hex')

        return join(this.#folder, `${name.slice(0, 32)}.bars`)
    }
}
