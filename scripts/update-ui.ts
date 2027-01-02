// Takes the components of shadcn/ui into `packages/ui/src` again, as its command line writes them: `npm run update:ui`, or `npm run update:ui -- button card`
// for some of them. Look at the difference before you keep it. To have a new style of all, raise `shadcn` in the package.json of `ui` first.
import { execFileSync } from 'node:child_process'
import {
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

/** These need a large package that most apps have no use for. */
const LEFT_OUT = ['chart.tsx', 'code-block.tsx', 'use-highlighted-code.ts']
const root = resolve(import.meta.dirname, '..')
const to = join(root, 'packages/ui/src')
const names = process.argv.slice(2)
const project = mkdtempSync(join(tmpdir(), 'app-kit-ui-'))

try {
    mkdirSync(join(project, 'src'))
    const write = (name: string, text: string) =>
        writeFileSync(join(project, name), text)
    write('package.json', '{ "name": "ui", "private": true, "type": "module" }')
    write('src/index.css', '@import "tailwindcss";')
    write(
        'tsconfig.json',
        '{ "compilerOptions": { "jsx": "react-jsx", "paths": { "@/*": ["./src/*"] } } }',
    )
    write(
        'components.json',
        readFileSync(join(root, 'packages/ui/components.json'), 'utf8'),
    )
    execFileSync(
        join(root, 'node_modules/.bin/shadcn'),
        [
            'add',
            ...(names.length > 0 ? names : ['--all']),
            '--yes',
            '--overwrite',
        ],
        { cwd: project, stdio: 'inherit' },
    )
    const taken = [
        ...files(join(project, 'src/components/ui')),
        ...files(join(project, 'src/hooks')),
    ].filter(([name]) => !LEFT_OUT.includes(name))
    for (const [name, text] of taken) {
        writeFileSync(
            join(to, name),
            text
                .replaceAll(/"@\/components\/ui\/([^"]+)"/g, '"./$1.tsx"')
                .replaceAll(/"@\/hooks\/([^"]+)"/g, '"./$1.ts"'),
        )
    }
    execFileSync(
        join(root, 'node_modules/.bin/biome'),
        ['format', '--write', to],
        { cwd: root, stdio: 'inherit' },
    )
    console.log(`\n${taken.length} files are in packages/ui/src`)
} finally {
    rmSync(project, { recursive: true, force: true })
}

function files(folder: string): [name: string, text: string][] {
    try {
        return readdirSync(folder).map(name => [
            name,
            readFileSync(join(folder, name), 'utf8'),
        ])
    } catch {
        // None of those asked for has one.
        return []
    }
}
