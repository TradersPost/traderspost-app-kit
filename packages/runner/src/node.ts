// For a program on a server.
import { createHash } from 'node:crypto'
import {
    appendFile,
    mkdir,
    open,
    readdir,
    readFile,
    rename,
    rm,
    writeFile,
} from 'node:fs/promises'
import { join } from 'node:path'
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

/** A journal in a file, one entry on each line. Only one program can have it at a time. */
export class FileJournal implements Journal {
    #path: string
    #lock: string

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

    async add(entry: Entry): Promise<void> {
        await appendFile(this.#path, `${JSON.stringify(entry)}\n`, {
            flush: true,
        })
    }

    async close(): Promise<void> {
        await rm(this.#lock, { force: true })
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
        const draft = `${path}.${process.pid}`
        await mkdir(this.#folder, { recursive: true, mode: 0o700 })
        await writeFile(draft, serialize(kept), { mode: 0o600 })
        // At once, so that nobody reads half of it.
        await rename(draft, path)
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
