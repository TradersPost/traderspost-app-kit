// @vitest-environment jsdom
// What opens over the page: a dialog, and a menu at a place.
import { cleanup, render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ActionMenu } from '../src/ActionMenu.tsx'
import { Button } from '../src/Button.tsx'
import { Dialog } from '../src/Dialog.tsx'

const onClose = vi.fn()

beforeEach(() => onClose.mockClear())
afterEach(cleanup)

/** A button that opens something. */
function Opens({ children }: { children: (close: () => void) => unknown }) {
    const [isOpen, setOpen] = useState(false)

    return (
        <>
            <Button onClick={() => setOpen(true)}>Open</Button>
            {isOpen &&
                (children(() => {
                    setOpen(false)
                    onClose()
                }) as React.ReactNode)}
        </>
    )
}

test('a dialog closes with Escape and gives the focus back', async () => {
    render(
        <Opens>
            {close => (
                <Dialog aria-label="One" onClose={close}>
                    <Button>Inside</Button>
                </Dialog>
            )}
        </Opens>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))
    await vi.waitFor(() =>
        expect(document.activeElement?.textContent).toBe('Inside'),
    )
    // Not by a click beside it, unless it says so.
    await userEvent.click(document.body)
    expect(onClose).not.toHaveBeenCalled()
    await userEvent.keyboard('{Escape}')

    expect(onClose).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog')).toBeNull()
    await vi.waitFor(() =>
        expect(document.activeElement?.textContent).toBe('Open'),
    )
})

test('a light dialog closes by a click beside it', async () => {
    render(
        <Dialog isLight aria-label="One" onClose={onClose}>
            Words
        </Dialog>,
    )
    await userEvent.click(screen.getByText('Words'))
    expect(onClose).not.toHaveBeenCalled()
    await userEvent.click(document.body)
    expect(onClose).toHaveBeenCalledOnce()
})

test('only the dialog on top closes', async () => {
    const onTop = vi.fn()
    const both = (hasTop: boolean) => (
        <>
            <Dialog isLight aria-label="One" onClose={onClose}>
                One
            </Dialog>
            {hasTop && (
                <Dialog aria-label="Two" onClose={onTop}>
                    <Button>Two</Button>
                </Dialog>
            )}
        </>
    )
    const { rerender } = render(both(false))
    await screen.findByRole('dialog', { name: 'One' })
    rerender(both(true))
    await userEvent.click(await screen.findByRole('button', { name: 'Two' }))
    await userEvent.keyboard('{Escape}')
    expect(onTop).toHaveBeenCalledOnce()
    expect(onClose).not.toHaveBeenCalled()

    rerender(both(false))
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledOnce()
})

test('a menu runs what is chosen once it is closed', async () => {
    const events: string[] = []
    const run = vi.fn(() => events.push('run'))
    render(
        <ActionMenu
            menu={{
                title: 'Long 10',
                actions: [
                    { label: 'Reverse', why: 'The market is closed', run },
                    { label: 'Add', run },
                ],
                placed: () => [20, 30],
            }}
            onClose={() => events.push('close')}
        />,
    )
    await userEvent.click(
        await screen.findByRole('menuitem', { name: /Reverse/ }),
    )
    expect(events).toEqual([])
    await userEvent.click(screen.getByRole('menuitem', { name: 'Add' }))
    expect(events).toEqual(['close', 'run'])
})

test('a button submits a form only when it says so', async () => {
    const onSubmit = vi.fn(event => event.preventDefault())
    render(
        <form onSubmit={onSubmit}>
            <Button>Plain</Button>
            <Button type="submit">Send</Button>
        </form>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Plain' }))
    expect(onSubmit).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(onSubmit).toHaveBeenCalledOnce()
})
