// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { BrokerArc } from '../src/BrokerArc.tsx'
import { BROKERS, BROKERS_PAGE } from '../src/brokers.ts'

beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    render(<BrokerArc isDiving={false} />)
})
afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
})

test('shows well-known brokers by their logo and name, and how many more there are', () => {
    const items = screen.getAllByRole('listitem')
    const named = items.slice(0, -1)
    for (const item of named) {
        expect(BROKERS).toContain(item.textContent)
        expect(item.querySelector('img')).not.toBeNull()
    }

    const more = screen.getByRole('link', { name: 'See all brokers' })
    expect(more.getAttribute('href')).toBe(BROKERS_PAGE)
    expect(more.textContent).toContain(`+${BROKERS.length - named.length}`)
})
