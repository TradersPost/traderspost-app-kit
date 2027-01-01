import {
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    realpathSync,
    rmSync,
    writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { build, createServer, type ViteDevServer } from 'vite'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { LIBRARY, library } from '../src/index.ts'

let root: string
let own: string
const write = (file: string, text: string) => {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, text)
}
const made = (name: string) =>
    `import { word } from 'some-package'\nexport default { name: '${name} ' + word, start() {} }`

beforeEach(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'app-kit-library-')))
    own = realpathSync(mkdtempSync(join(tmpdir(), 'app-kit-own-')))
    process.env.TRADERSPOST_LIBRARY = own
    write(
        join(root, 'node_modules/some-package/package.json'),
        '{"name": "some-package", "type": "module", "exports": "./index.js"}',
    )
    write(
        join(root, 'node_modules/some-package/index.js'),
        "export const word = 'of the app'",
    )
})
afterEach(() => {
    delete process.env.TRADERSPOST_LIBRARY
    rmSync(root, { recursive: true, force: true })
    rmSync(own, { recursive: true, force: true })
})

const options = () => ({
    root,
    configFile: false as const,
    logLevel: 'silent' as const,
    plugins: [library()],
    // No page asks for anything here, and nothing changes.
    server: { middlewareMode: true, ws: false as const, watch: null },
    optimizeDeps: { noDiscovery: true },
    // A browser gets every package through Vite. Without this, who asks for one first decides here.
    ssr: { noExternal: true as const },
})
const read = async (server: ViteDevServer) =>
    (await server.ssrLoadModule(LIBRARY)) as {
        indicators: Record<string, { name: string }>
        strategies: Record<string, { name: string }>
        problems: { file: string; text: string }[]
    }

test('an app has its own, those of the person, and the packages for both', async () => {
    write(join(root, 'library/indicators/cloud.ts'), made('Cloud'))
    write(join(own, 'indicators/band.ts'), made('Band'))
    write(join(own, 'strategies/dips.ts'), made('Dips'))
    write(join(own, 'strategies/index.ts'), 'no code')
    write(join(own, 'strategies/broken.ts'), 'export default 3')
    const server = await createServer(options())
    const found = await read(server)
    await server.close()

    expect(found.problems).toEqual([
        {
            file: 'strategies/broken.ts',
            text: expect.stringContaining('export default'),
        },
    ])
    expect(found.indicators.cloud?.name).toBe('Cloud of the app')
    expect(found.indicators.band?.name).toBe('Band of the app')
    expect(Object.keys(found.strategies)).toEqual(['dips'])
})

test('without any folder the lists are empty', async () => {
    delete process.env.TRADERSPOST_LIBRARY
    const server = await createServer(options())
    const found = await read(server)
    await server.close()

    expect(found).toMatchObject({
        indicators: {},
        strategies: {},
        problems: [],
    })
})

test('a built app has them in it', async () => {
    write(join(own, 'indicators/band.ts'), made('Band'))
    write(
        join(root, 'index.html'),
        '<script type="module" src="/main.ts"></script>',
    )
    write(
        join(root, 'main.ts'),
        `import { indicators } from '${LIBRARY}'\nconsole.log(indicators)`,
    )
    await build({ ...options(), build: { target: 'es2024' } })
    const assets = join(root, 'dist/assets')

    expect(
        readdirSync(assets)
            .map(name => readFileSync(join(assets, name), 'utf8'))
            .join(),
    ).toContain('Band ')
})
