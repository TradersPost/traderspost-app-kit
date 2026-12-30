// @vitest-environment jsdom
import './dialogs.ts'
import { cleanup, render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import {
    type Instrument,
    PriceAlerts,
    Signals,
    Watchlist,
} from '@traderspost/accounts'
import type { Quote, TradersPostClient } from '@traderspost/sdk'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ACCOUNT } from '../../accounts/test/orders.ts'
import { AlertDialog } from '../src/AlertDialog.tsx'
import { SignalToasts } from '../src/SignalToasts.tsx'
import { ThemeSwitch } from '../src/ThemeSwitch.tsx'
import { Theme } from '../src/theme.ts'
import { WatchlistPanel } from '../src/WatchlistPanel.tsx'

const row = (symbol: string): Instrument => ({
    symbol,
    assetClass: 'us_equity',
    about: `About ${symbol}`,
})
const quotes = {
    quotes: (
        _account: string | undefined,
        symbols: string[],
        onQuote: (quote: Quote) => void,
    ) => {
        for (const symbol of symbols) {
            onQuote({ symbol, last: '100', status: 'live' } as unknown as Quote)
        }

        return () => {}
    },
}

beforeEach(() => {
    localStorage.clear()
    Element.prototype.scrollIntoView = () => {}
    vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
})

test('a symbol is shown, added and taken off the watchlist', async () => {
    const watchlist = new Watchlist({} as TradersPostClient, quotes, {
        start: [row('AAPL')],
    })
    watchlist.follow(ACCOUNT)
    const onSymbol = vi.fn()
    render(
        <WatchlistPanel
            watchlist={watchlist}
            account={ACCOUNT}
            find={async () => [row('MSFT')]}
            onSymbol={onSymbol}
        />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'AAPL' }))
    expect(onSymbol).toHaveBeenCalledExactlyOnceWith(row('AAPL'))

    await userEvent.type(
        screen.getByRole('combobox', { name: 'Add a symbol' }),
        'ms{Enter}',
    )
    expect(await screen.findByRole('button', { name: 'MSFT' })).toBeTruthy()

    await userEvent.click(screen.getByRole('button', { name: 'Remove AAPL' }))
    await vi.waitFor(() =>
        expect(screen.queryByRole('button', { name: 'AAPL' })).toBeNull(),
    )
})

test('an alert is set and removed, and none while no price is known', async () => {
    const alerts = new PriceAlerts(quotes, { onReached: () => {} })
    const dialog = (price: number | null) => (
        <AlertDialog
            alerts={alerts}
            instrument={row('AAPL')}
            price={price}
            onClose={() => {}}
        />
    )
    const { rerender } = render(dialog(null))
    await userEvent.type(screen.getByRole('textbox'), '110')
    const set = screen.getByRole<HTMLButtonElement>('button', {
        name: 'Set alert',
    })
    expect(set.disabled).toBe(true)

    rerender(dialog(100))
    await userEvent.click(set)
    expect(alerts.all).toMatchObject([{ price: 110, way: 'up' }])

    await userEvent.click(
        screen.getByRole('button', { name: /Remove the alert: AAPL rises/ }),
    )
    expect(alerts.all).toEqual([])
})

test('news is shown with its symbol until it is dismissed', async () => {
    const signals = new Signals()
    const onSymbol = vi.fn()
    render(<SignalToasts signals={signals} onSymbol={onSymbol} />)
    signals.tell({
        kind: 'alert',
        title: 'AAPL rose to 110.00',
        text: 'Last trade at 110.02.',
        instrument: row('AAPL'),
    })
    await userEvent.click(
        await screen.findByRole('button', { name: 'Show AAPL', hidden: true }),
    )
    expect(onSymbol).toHaveBeenCalledOnce()
    await userEvent.click(
        screen.getByRole('button', { name: /^Dismiss/, hidden: true }),
    )
    expect(signals.all).toEqual([])
})

test('the theme is chosen, follows the device, and is there the next time', async () => {
    const device = Object.assign(new EventTarget(), { matches: false })
    vi.stubGlobal('matchMedia', () => device)
    const shown = () => document.documentElement.dataset.theme
    render(<ThemeSwitch theme={new Theme()} />)
    expect(shown()).toBe('dark')

    await userEvent.click(screen.getByRole('radio', { name: 'Light' }))
    expect(shown()).toBe('light')
    expect(new Theme().choice).toBe('light')

    await userEvent.click(screen.getByRole('radio', { name: 'Auto' }))
    expect(shown()).toBe('dark')
    device.matches = true
    device.dispatchEvent(new Event('change'))
    expect(shown()).toBe('light')
    vi.unstubAllGlobals()
})
