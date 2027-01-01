// The indicators and strategies a person keeps for themselves, in a folder with one file for each. Every app that asks for them has them.

import { existsSync, readdirSync } from 'node:fs'
import { basename, join, resolve, sep } from 'node:path'
import type { Plugin } from 'vite'

/** What an app imports. */
export const LIBRARY = 'virtual:traderspost-library'
const LOADED = `\0${LIBRARY}`
/** The folder of the person, for all of their apps. */
const VARIABLE = 'TRADERSPOST_LIBRARY'
const KINDS = ['indicators', 'strategies'] as const

/** The folders to look in. What is in a later one wins over the same name in an earlier one. */
function foldersOf(root: string): string[] {
    const own = process.env[VARIABLE]

    return [
        ...(own === undefined || own === '' ? [] : [resolve(own)]),
        join(root, 'library'),
    ]
}

function filesIn(folder: string): string[] {
    return existsSync(folder)
        ? readdirSync(folder)
              .filter(
                  name =>
                      /^[\w-]+\.ts$/.test(name) &&
                      name !== 'index.ts' &&
                      !name.endsWith('.d.ts'),
              )
              .sort()
        : []
}

/**
 * Gives an app `virtual:traderspost-library`: `indicators` and `strategies`, each by the name of its file, and `problems` with the files that
 * could not be loaded. They come from `library/indicators` and `library/strategies` of the app, and from the same folders of the one that
 * `TRADERSPOST_LIBRARY` names in the environment. While developing, the page follows when a file there changes.
 */
export function library(): Plugin {
    let root = ''
    const isOurs = (file: string) =>
        foldersOf(root).some(folder => file.startsWith(folder + sep))

    return {
        name: 'traderspost-library',
        enforce: 'pre',
        config: ({ root: given = process.cwd() }) => {
            root = resolve(given)

            return { server: { fs: { allow: [root, ...foldersOf(root)] } } }
        },
        configResolved: config => {
            root = config.root
        },
        async resolveId(id, importer) {
            if (id === LIBRARY) {
                return LOADED
            }
            // The packages of the app are those of the library too, which needs none installed.
            if (
                importer !== undefined &&
                isOurs(importer) &&
                /^[@\w]/.test(id)
            ) {
                return this.resolve(id, join(root, 'index.html'), {
                    skipSelf: true,
                })
            }

            return null
        },
        load(id) {
            if (id !== LOADED) {
                return null
            }
            const parts = KINDS.map(kind => {
                const files = new Map(
                    foldersOf(root).flatMap(folder =>
                        filesIn(join(folder, kind)).map(
                            name =>
                                [
                                    basename(name, '.ts'),
                                    join(folder, kind, name),
                                ] as const,
                        ),
                    ),
                )
                const lines = [...files].map(
                    ([name, file]) =>
                        `[${JSON.stringify(name)}, () => import(${JSON.stringify(file)})]`,
                )

                return `export const ${kind} = await all('${kind}', [${lines.join(', ')}])`
            })

            // One with a mistake does not take the page or the others away.
            return [
                'export const problems = []',
                'async function all(kind, files) {',
                '    const found = await Promise.all(files.map(async ([name, load]) => {',
                '        try {',
                '            const { default: one } = await load()',
                "            if (typeof one?.start !== 'function') throw new Error('It has no `export default` with a `start`.')",
                '            return [[name, one]]',
                '        } catch (error) {',
                '            const file = [kind, name].join("/") + ".ts"',
                '            console.error(file, error)',
                '            problems.push({ file, text: error instanceof Error ? error.message : String(error) })',
                '            return []',
                '        }',
                '    }))',
                '    return Object.fromEntries(found.flat())',
                '}',
                ...parts,
            ].join('\n')
        },
        configureServer(server) {
            const folders = foldersOf(root)
            server.watcher.add(folders)
            // A file that is new or gone changes the list, which is only in our module.
            const follow = (file: string) => {
                if (!isOurs(resolve(file))) {
                    return
                }
                const module = server.moduleGraph.getModuleById(LOADED)
                if (module !== undefined) {
                    server.moduleGraph.invalidateModule(module)
                }
                server.ws.send({ type: 'full-reload' })
            }
            server.watcher.on('add', follow)
            server.watcher.on('unlink', follow)
        },
    }
}
