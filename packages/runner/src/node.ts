// For a program on a server.
import { appendFile, open, readFile, rm } from 'node:fs/promises'
import type { Entry, Journal } from './journal.ts'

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
