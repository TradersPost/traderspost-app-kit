import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, createServer } from 'vite'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { logoOf } from '../../react/src/brokers.ts'
import { sourcesOf, traderspost } from '../src/plugin.ts'

const PAGE =
    '<head><meta http-equiv="Content-Security-Policy" content="%CONTENT_SECURITY_POLICY%" /></head>'
let root: string

beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'app-kit-vite-'))
    writeFileSync(join(root, 'index.html'), PAGE)
    writeFileSync(join(root, 'NOTICE'), 'Made by others.')
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

const options = () => ({
    root,
    configFile: false as const,
    logLevel: 'silent' as const,
    plugins: [
        traderspost({ port: 8999, connect: ['https://news.example.com'] }),
    ],
})

test('the built page has the policy, and the licenses are beside it', async () => {
    await build(options())
    const page = readFileSync(join(root, 'dist/index.html'), 'utf8')

    expect(page).toContain("script-src 'self';")
    expect(page).toContain(
        "connect-src 'self' https://api.traderspost.io wss://api.traderspost.io https://*.traderspost.io wss://*.traderspost.io https://news.example.com;",
    )
    expect(page).toContain(new URL(logoOf('any')).origin)
    expect(readFileSync(join(root, 'dist/NOTICE.txt'), 'utf8')).toBe(
        'Made by others.',
    )
})

test('a page without a place for the policy is not built', async () => {
    writeFileSync(join(root, 'index.html'), '<head></head>')

    await expect(build(options())).rejects.toThrow('index.html has no policy')
})

test('only while developing a script in the page can run', async () => {
    const server = await createServer(options())
    const page = await server.transformIndexHtml('/', PAGE)
    await server.close()

    expect(page).toContain("script-src 'self' 'nonce-dev';")
})

test('the page may connect to the API and the hosts beside it only', () => {
    expect(sourcesOf('http://127.0.0.1:8903')).toBe(
        'http://127.0.0.1:8903 ws://127.0.0.1:8903',
    )
    // Never a whole top-level domain.
    expect(sourcesOf('https://example.com')).toBe(
        'https://example.com wss://example.com',
    )
})
