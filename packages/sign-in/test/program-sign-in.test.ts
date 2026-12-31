import { startMock } from '@traderspost/mock'
import { Scope } from '@traderspost/sdk'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { LOOK_SCOPES } from '../src/index.ts'
import { keychain, memory, ProgramSignIn } from '../src/node.ts'

let mock: Awaited<ReturnType<typeof startMock>>
beforeAll(async () => {
    mock = await startMock({ port: 0 })
})
afterAll(() => mock.close())

/** Does what the person does on the page of TradersPost, and gives what their browser shows then. */
async function press(url: string, what: 'code=' | 'error='): Promise<string> {
    const page = await (await fetch(url)).text()
    const link = [...page.matchAll(/href="([^"]+)"/g)]
        .map(([, href = '']) => href.replaceAll('&amp;', '&'))
        .find(href => href.includes(what))
    if (link === undefined) {
        throw new Error(page)
    }

    return (await fetch(link)).text()
}

const make = (open: (url: string) => unknown, store = memory()) =>
    new ProgramSignIn({ appName: 'My <bot>', api: mock.url, store, open })

test('a program signs in in the browser, stays signed in, and signs out', async () => {
    const store = memory()
    let asked = new URLSearchParams()
    let shown: Promise<string> | undefined
    const signIn = make(async url => {
        asked = new URL(url).searchParams
        const back = asked.get('redirect_uri') ?? ''
        // Another page does not know the state.
        expect((await fetch(`${back}?state=wrong&code=x`)).status).toBe(404)
        shown = press(url, 'code=')
    }, store)
    expect(await signIn.start(LOOK_SCOPES)).toBe('signed-in')
    expect(await shown).toContain(
        'You are signed in. Go back to My &#60;bot&#62;.',
    )
    expect(asked.get('redirect_uri')).toMatch(/^http:\/\/127\.0\.0\.1:\d+\//)
    expect(asked.get('scope')).not.toContain(Scope.WriteTradingLive)
    expect(await signIn.token()).not.toBe('')
    // Nothing listens any more.
    await expect(fetch(asked.get('redirect_uri') ?? '')).rejects.toThrow()

    const later = make(() => expect.unreachable(), store)
    expect(later.isSignedIn).toBe(true)
    await later.end()
    expect(make(() => {}, store).isSignedIn).toBe(false)
})

test('the person can refuse', async () => {
    let shown: Promise<string> | undefined
    const signIn = make(url => {
        shown = press(url, 'error=')
    })
    expect(await signIn.start(LOOK_SCOPES)).toBe('refused')
    expect(await shown).toContain('You did not allow it.')
    expect(signIn.isSignedIn).toBe(false)
})

test('it stops waiting when it is told to, or started again', async () => {
    const opened: (() => void)[] = []
    const signIn = make(() => opened.shift()?.())
    const isOpen = () => new Promise<void>(resolve => opened.push(resolve))
    let open = isOpen()
    const first = signIn.start(LOOK_SCOPES)
    await open
    open = isOpen()
    const second = signIn.start(LOOK_SCOPES)
    expect(await first).toBe('failed')
    await open
    signIn.cancel()
    expect(await second).toBe('failed')
})

test('a call that is not signed in any more ends the sign-in', async () => {
    const signIn = make(url => void press(url, 'code='))
    await signIn.start(LOOK_SCOPES)
    signIn.clientOptions.onResponse?.({ status: 200 } as never)
    expect(signIn.isSignedIn).toBe(true)
    signIn.clientOptions.onResponse?.({ status: 401 } as never)
    expect(signIn.isSignedIn).toBe(false)
})

test.runIf(process.platform === 'darwin')(
    'the keychain keeps a sign-in of any length, and forgets it',
    () => {
        const store = keychain(`App Kit test ${process.pid}`)
        const key = 'a "key" \\ é'
        const long = JSON.stringify({
            token: 'x'.repeat(5000),
            odd: 'a b" -x\n',
        })
        try {
            store.setItem(key, long)
            expect(store.getItem(key)).toBe(long)
            store.setItem(key, '{}')
            expect(store.getItem(key)).toBe('{}')
            expect(store.getItem('another')).toBeNull()
        } finally {
            store.removeItem(key)
        }
        expect(store.getItem(key)).toBeNull()
    },
)

test.runIf(process.platform !== 'darwin')(
    'without a keychain it says what to do',
    () => {
        expect(() => keychain()).toThrow('`store`')
    },
)
