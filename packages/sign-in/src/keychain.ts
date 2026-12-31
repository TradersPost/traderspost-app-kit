// Keeps texts in the keychain of a Mac: not in a file, and not in a command that other programs can see.

import { spawnSync } from 'node:child_process'
import type { KeyStore } from './session.ts'

const SECURITY = '/usr/bin/security'

/** `security` cuts off a longer line, so a long text is in several entries. */
const PIECE = 2000

/** For the sign-in of a program. With a `name`, several copies of one program have a sign-in each. */
export function keychain(name = ''): KeyStore {
    if (process.platform !== 'darwin') {
        throw new Error(
            'Only a Mac has this keychain. Say where to keep the sign-in, with `store`.',
        )
    }
    const entry = (key: string) =>
        // Nothing in a name can end the quotes it is in.
        `${name === '' ? '' : `${name} `}${key}`.replace(
            /[^\x20-\x7e]|["\\]/g,
            '_',
        )

    return {
        getItem: key => whole(read(entry(key))),
        setItem: (key, value) => write(entry(key), value),
        removeItem: key => remove(entry(key), 0),
    }
}

/** For as long as the program runs. */
export function memory(): KeyStore {
    const kept = new Map<string, string>()

    return {
        getItem: key => kept.get(key) ?? null,
        setItem: (key, value) => void kept.set(key, value),
        removeItem: key => void kept.delete(key),
    }
}

const place = (service: string, index: number) => [
    '-a',
    `part-${index}`,
    '-s',
    service,
]

function write(service: string, text: string): void {
    // As letters and numbers, so that nothing in it is read as a command.
    const all = Buffer.from(text).toString('base64url')
    const count = Math.ceil(all.length / PIECE)
    for (let index = 0; index < count; index++) {
        const piece = all.slice(index * PIECE, (index + 1) * PIECE)
        // Over its input, as other programs can read the arguments.
        spawnSync(SECURITY, ['-i'], {
            input: `add-generic-password -U -a part-${index} -s "${service}" -w ${piece}\n`,
            stdio: ['pipe', 'ignore', 'ignore'],
        })
    }
    remove(service, count)
    if (read(service) !== text) {
        throw new Error('The keychain of this Mac did not take the sign-in.')
    }
}

function read(service: string): string | null {
    const pieces: string[] = []
    for (;;) {
        const { status, stdout } = spawnSync(
            SECURITY,
            ['find-generic-password', ...place(service, pieces.length), '-w'],
            { encoding: 'utf8' },
        )
        if (status !== 0) {
            return pieces.length === 0
                ? null
                : Buffer.from(pieces.join(''), 'base64url').toString()
        }
        pieces.push(stdout.trim())
    }
}

function remove(service: string, from: number): void {
    for (let index = from; ; index++) {
        const { status } = spawnSync(
            SECURITY,
            ['delete-generic-password', ...place(service, index)],
            { stdio: 'ignore' },
        )
        if (status !== 0) {
            return
        }
    }
}

/** A program can end while it writes, and half a sign-in is none. */
function whole(text: string | null): string | null {
    try {
        JSON.parse(text ?? '')

        return text
    } catch {
        return null
    }
}
