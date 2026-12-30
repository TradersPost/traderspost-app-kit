// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { SignInPage } from '../src/SignInPage.tsx'
import { startApp } from '../src/start-app.tsx'

let root: HTMLElement
const signIn = {
    isSignedIn: true,
    resume: vi.fn(async (): Promise<'signed-in' | 'refused' | null> => null),
    end: vi.fn(async () => {}),
}

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    vi.stubGlobal('location', { hostname: '127.0.0.1', reload: vi.fn() })
    root = document.body.appendChild(document.createElement('div'))
    signIn.isSignedIn = true
})
afterEach(() => {
    cleanup()
    root.remove()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

const start = (open: Parameters<typeof startApp>[0]['open']) =>
    act(() =>
        startApp({
            signIn,
            root,
            open,
            welcome: reason => `Welcome ${reason}`,
        }),
    )

test('waits for the accounts, then shows the page', async () => {
    signIn.resume.mockResolvedValueOnce('signed-in')
    await start(async ({ show, isNew }) => {
        expect(isNew).toBe(true)
        show('My accounts')
    })

    expect(root.textContent).toBe('My accounts')
})

test('says why the accounts could not be read, with a way out', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await start(async () => {
        throw new TypeError('Failed to fetch')
    })
    expect(screen.getByRole('alert').textContent).toContain(
        'No answer came back.',
    )

    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(signIn.end).toHaveBeenCalledOnce()
})

test('asks to sign in, and opens nothing before', async () => {
    signIn.isSignedIn = false
    signIn.resume.mockResolvedValueOnce('refused')
    const open = vi.fn()
    await start(open)

    expect(root.textContent).toBe('Welcome refused')
    expect(open).not.toHaveBeenCalled()
})

test('real money is only asked for when the person chose it, and a failure can be tried again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const onSignIn = vi
        .fn(async (_: boolean) => {})
        .mockRejectedValueOnce(new Error('No answer'))
    render(
        <SignInPage
            title="My app"
            lead="What it does"
            help="What it cannot do"
            asksForLive
            reason={null}
            onSignIn={onSignIn}
        />,
    )
    const go = () => screen.getByRole('button')
    await userEvent.click(go())
    expect(onSignIn).toHaveBeenLastCalledWith(false)
    expect(screen.getByRole('alert').textContent).toContain('Try again')

    await userEvent.click(screen.getByRole('checkbox'))
    await userEvent.click(go())
    expect(onSignIn).toHaveBeenLastCalledWith(true)
    expect(go().hasAttribute('disabled')).toBe(true)
})
