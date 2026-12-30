// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { Store } from '@traderspost/accounts'
import type { NotQuick, QuickTrader } from '@traderspost/orders'
import { afterEach, expect, test, vi } from 'vitest'
import { ACCOUNT } from '../../accounts/test/orders.ts'
import { TapButtons, TapSwitch } from '../src/orders.ts'

afterEach(cleanup)

const BTC = { symbol: 'BTC-USD', assetClass: 'crypto', about: '' } as const

function quickWith(parts: object, why: NotQuick | null = null) {
    return Object.assign(new Store(), {
        armed: { account: ACCOUNT, instrument: BTC, max: 1 },
        now: null,
        isFlattening: false,
        isUnclear: false,
        position: undefined,
        whyNot: () => why,
        whyNotFor: () => null,
        sizeOf: (_: string, quantity: string) => quantity,
        enter: vi.fn(),
        arm: vi.fn(),
        ...parts,
    }) as unknown as QuickTrader
}
const shared = { account: ACCOUNT, instrument: BTC }

test('a tap sends the quantity with its exits', async () => {
    const quick = quickWith({})
    render(
        <TapButtons
            {...shared}
            quick={quick}
            quantity="0.1"
            exitsOf={() => ({ stopLoss: '99' }) as never}
        />,
    )
    await userEvent.click(screen.getByRole('button', { name: /^Buy/ }))

    expect(quick.enter).toHaveBeenCalledExactlyOnceWith('buy', '0.1', {
        stopLoss: '99',
    })
})

test('a tap does nothing once there is a reason, also before it is drawn', async () => {
    let why: NotQuick | null = null
    const quick = quickWith({ whyNot: () => why })
    render(<TapButtons {...shared} quick={quick} quantity="0.1" />)
    why = 'max'
    await userEvent.click(screen.getByRole('button', { name: /^Buy/ }))

    expect(quick.enter).not.toHaveBeenCalled()
})

test('says why below the buttons', () => {
    render(
        <TapButtons
            {...shared}
            quick={quickWith({})}
            quantity="0.1"
            whyNot={action => (action === 'buy' ? 'There is no price.' : '')}
        />,
    )

    expect(screen.getByText('Buy: There is no price.')).toBeTruthy()
})

test('is turned on only with a largest position, and only by the person', async () => {
    const quick = quickWith({ armed: null })
    const { rerender } = render(
        <TapSwitch {...shared} quick={quick} max="" onMax={() => {}} />,
    )
    const button = () =>
        screen.getByRole<HTMLButtonElement>('button', { name: /^Turn on/ })
    expect(button().disabled).toBe(true)

    rerender(<TapSwitch {...shared} quick={quick} max="2" onMax={() => {}} />)
    expect(quick.arm).not.toHaveBeenCalled()
    await userEvent.click(button())
    expect(quick.arm).toHaveBeenCalledExactlyOnceWith(BTC, 2)
})
