// Makes an app with `@traderspost/create-app` as a customer would, with the packages as they are here, and runs its checks.
// With `--browser` its browser tests too.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const PACKAGES = [
    'accounts',
    'analytics',
    'chart',
    'orders',
    'ui',
    'react',
    'sign-in',
    'vite',
    'mock',
    'create-app',
]
const folder = mkdtempSync(join(tmpdir(), 'starter-'))
const app = join(folder, 'my-app')
const run = (command: string, args: string[], cwd = app) =>
    execFileSync(command, args, { cwd, stdio: 'inherit', timeout: 240_000 })
/** The file of a package, as `npm pack` names it. */
const packed = (name: string) => {
    const { version } = JSON.parse(
        readFileSync(join(root, 'packages', name, 'package.json'), 'utf8'),
    )

    return join(folder, `traderspost-${name}-${version}.tgz`)
}

try {
    run(
        'npm',
        [
            'pack',
            '--silent',
            '--pack-destination',
            folder,
            ...PACKAGES.map(name => `./packages/${name}`),
        ],
        root,
    )
    run(
        'npx',
        ['--yes', '--package', packed('create-app'), 'create-app', 'my-app'],
        folder,
    )
    // Not those of the last release.
    const file = join(app, 'package.json')
    writeFileSync(
        file,
        readFileSync(file, 'utf8').replaceAll(
            /"@traderspost\/([a-z-]+)": "https:[^"]+"/g,
            (_, name: string) =>
                `"@traderspost/${name}": "file:${packed(name)}"`,
        ),
    )
    run('npm', ['install', '--no-audit', '--no-fund'])
    run('npm', ['run', 'check'])
    if (process.argv.includes('--browser')) {
        run('npm', ['run', 'test:e2e'])
    }
    console.log('The starter app works.')
} finally {
    rmSync(folder, { recursive: true, force: true })
}
