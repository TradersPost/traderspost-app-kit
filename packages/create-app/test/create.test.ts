import {
    existsSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { addGuide, createApp, GUIDE } from '../src/create.ts'

const PACKAGES = join(import.meta.dirname, '../..')
const packageAt = (folder: string) =>
    JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'))

let folder: string
beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'create-app-'))
})
afterEach(() => rmSync(folder, { recursive: true }))

test('makes an app with a name npm allows', () => {
    const app = join(folder, 'My App!')
    createApp(app)

    expect(packageAt(app).name).toBe('my-app')
    expect(readdirSync(app)).toEqual(
        expect.arrayContaining(['.env', '.gitignore', '.npmrc', 'biome.json']),
    )
    expect(readdirSync(app).filter(name => name.startsWith('_'))).toEqual([])
})

test('writes over nothing', () => {
    writeFileSync(join(folder, 'mine.txt'), 'mine')

    expect(() => createApp(folder)).toThrow('is not empty')
    expect(readdirSync(folder)).toEqual(['mine.txt'])
})

test('adds only the guide to an app that is there', () => {
    addGuide(folder)

    expect(readdirSync(folder)).toEqual(['docs'])
    expect(existsSync(join(folder, GUIDE))).toBe(true)
    expect(() => addGuide(folder)).toThrow('is there already')
})

test('the app uses the packages as they are now, all of one release', () => {
    const { dependencies, devDependencies } = packageAt(
        join(PACKAGES, 'create-app/template'),
    )
    const links = Object.entries<string>({
        ...dependencies,
        ...devDependencies,
    }).filter(([, from]) => from.includes('/traderspost-app-kit/'))

    expect(links).toHaveLength(8)
    for (const [name, link] of links) {
        const short = name.replace('@traderspost/', '')
        const { version } = packageAt(join(PACKAGES, short))
        expect(link).toMatch(
            new RegExp(`/v[0-9.]+/traderspost-${short}-${version}\\.tgz$`),
        )
    }
    expect(new Set(links.map(([, link]) => link.split('/').at(-2))).size).toBe(
        1,
    )
})

// npx keeps what it once got from an address, so a command with `latest` in it would go on giving an old one.
test('the commands in the READMEs get the release of the template', () => {
    const { dependencies } = packageAt(join(PACKAGES, 'create-app/template'))
    const release = dependencies['@traderspost/react'].split('/').at(-2)
    const from = ['../README.md', 'create-app/README.md', 'mock/README.md']
        .map(file => readFileSync(join(PACKAGES, file), 'utf8'))
        .flatMap(text => [
            ...text.matchAll(/releases\/(\S+)\/(?:create-app|mock)\.tgz/g),
        ])
        .map(([, one]) => one)

    expect(new Set(from)).toEqual(new Set([`download/${release}`]))
})

test('the guide names only what the packages have', () => {
    const guide = readFileSync(
        join(PACKAGES, 'create-app/template', GUIDE),
        'utf8',
    )
    const sources = readdirSync(PACKAGES)
        .flatMap(name =>
            readdirSync(join(PACKAGES, name, 'src')).map(file =>
                join(PACKAGES, name, 'src', file),
            ),
        )
        .filter(file => /\.tsx?$/.test(file))
        .map(file => readFileSync(file, 'utf8'))
        .join('\n')
    const names = [
        ...guide.matchAll(/`([A-Z][a-z]+[A-Za-z]*|[a-z]+[A-Z][A-Za-z]*)`/g),
    ]
        .map(([, name]) => name)
        // Of the SDK.
        .filter(name => name !== 'createClient')

    expect(names.length).toBeGreaterThan(30)
    expect(
        names.filter(
            name =>
                !new RegExp(
                    `export (async )?(function|class|const) ${name}\\b`,
                ).test(sources),
        ),
    ).toEqual([])
})
