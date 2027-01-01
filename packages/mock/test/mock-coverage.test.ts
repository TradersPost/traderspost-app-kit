// That the mock has all of the API that the SDK has, and that the page about it says so.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { OPERATIONS } from '../src/operations.ts'
import { SCENARIOS } from '../src/scenarios.ts'
import { type Mock, startMock } from '../src/server.ts'
import { call } from './call.ts'

/** Every call of the SDK, as `GET account`. */
function callsOfSdk(): string[] {
    const file = createRequire(import.meta.url).resolve('@traderspost/sdk')
    const calls = readFileSync(file, 'utf8').matchAll(
        /let urlPath = `\/v1\/([^`]+)`;[\s\S]*?method: "(\w+)"/g,
    )

    return [...calls].map(([, path, method]) => `${method} ${path}`)
}
const ownCalls = OPERATIONS.map(({ method, path }) => `${method} ${path}`)
const coverage = readFileSync(
    new URL('../COVERAGE.md', import.meta.url),
    'utf8',
)

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')

let mock: Mock

beforeAll(async () => {
    mock = await startMock()
})
afterAll(() => mock.close())

test('has every call of the SDK, and no other', () => {
    const calls = callsOfSdk()

    expect(calls.length).toBeGreaterThan(90)
    expect(ownCalls.toSorted()).toEqual(calls.toSorted())
})

test('answers every one of them', async () => {
    const nobody = '00000000-0000-4000-8000-999999999999'
    const answers = await Promise.all(
        ownCalls.map(async what => {
            const path = what.replace(/\{\w+\}/g, nobody)
            const body = what.startsWith('GET') ? undefined : {}

            return [what, (await call(mock, path, body)).status] as const
        }),
    )

    expect(
        answers.filter(([, status]) => ![200, 201, 404, 422].includes(status)),
    ).toEqual([])
})

test('the page about it lists every call', () => {
    const listed = [...coverage.matchAll(/^\| `(\w+ \S+)` +\|/gm)].map(
        ([, what]) => what ?? '',
    )

    expect(listed.toSorted()).toEqual(ownCalls.toSorted())
})

test('the README lists every scenario as the mock does', () => {
    for (const { name, description } of SCENARIOS) {
        expect(readme).toMatch(
            new RegExp(
                `^\\| \`${name}\` +\\| ${RegExp.escape(description)} +\\|$`,
                'm',
            ),
        )
    }
})
