import {
    cpSync,
    existsSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    renameSync,
    writeFileSync,
} from 'node:fs'
import { basename, dirname, join } from 'node:path'

const TEMPLATE = join(import.meta.dirname, '../template')
/** Where the guide for agents is in an app. */
export const GUIDE = 'docs/app-kit.md'
/** Files whose own name npm would leave out of the package, or that would be taken for one of this repository. */
const RENAMED = {
    _gitignore: '.gitignore',
    _npmrc: '.npmrc',
    _env: '.env',
    '_biome.json': 'biome.json',
}

/** Makes the app in a folder that is new or empty. */
export function createApp(folder: string): void {
    if (existsSync(folder) && readdirSync(folder).length > 0) {
        throw new Error(`${folder} is not empty. Choose a new folder.`)
    }
    cpSync(TEMPLATE, folder, { recursive: true })
    for (const [from, to] of Object.entries(RENAMED)) {
        renameSync(join(folder, from), join(folder, to))
    }
    const file = join(folder, 'package.json')
    const app = JSON.parse(readFileSync(file, 'utf8')) as object
    writeFileSync(
        file,
        `${JSON.stringify({ ...app, name: nameOf(folder) }, null, 4)}\n`,
    )
}

/** Adds the guide to an app that is there already. */
export function addGuide(folder: string): void {
    const file = join(folder, GUIDE)
    if (existsSync(file)) {
        throw new Error(
            `${GUIDE} is there already. Delete it to get a new one.`,
        )
    }
    mkdirSync(dirname(file), { recursive: true })
    cpSync(join(TEMPLATE, GUIDE), file)
}

/** The folder as npm allows it for a name. */
function nameOf(folder: string): string {
    const name = basename(folder)
        .toLowerCase()
        .replaceAll(/[^a-z0-9-]+/g, '-')
        .replaceAll(/^-+|-+$/g, '')

    return name === '' ? 'my-trading-app' : name
}
