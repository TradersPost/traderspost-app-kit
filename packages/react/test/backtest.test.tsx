// @vitest-environment jsdom
// The parts of `@traderspost/react/backtest` on a real test and the mock.
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { defineStrategy } from '@traderspost/engine'
import { type Mock, startMock } from '@traderspost/mock'
import { Backtest } from '@traderspost/runner'
import { SIMULATED_TEXT } from '@traderspost/runner/text'
import { createClient } from '@traderspost/sdk'
import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    expect,
    test,
} from 'vitest'
import {
    StrategyFields,
    TestFields,
    TestNotes,
    TestProgress,
} from '../src/backtest.ts'

const strategy = defineStrategy({
    name: 'Every few bars',
    inputs: {
        barsBetween: { kind: 'number', default: 5, min: 2 },
        way: { kind: 'choice', default: 'long', choices: ['long', 'short'] },
        isOn: { kind: 'switch', default: true, label: 'Trade' },
    },
    start: desk => () => {
        const { barsBetween, way, isOn } = desk.inputs
        if (isOn && desk.index % barsBetween === 0) {
            desk.orders.enter(way === 'short' ? 'short' : 'long')
        } else if (desk.index % barsBetween === 1) {
            desk.orders.close()
        }
    },
})
const quiet = defineStrategy({ name: 'Nothing', start: () => () => {} })

let mock: Mock
let backtest: Backtest
beforeAll(async () => {
    mock = await startMock()
})
beforeEach(() => {
    backtest = new Backtest(
        createClient({ baseUrl: mock.url, token: mock.token }),
        {
            strategy,
            ticker: { symbol: 'AAPL', assetClass: 'us_equity', about: '' },
            account: null,
            timeframe: '1d',
            session: 'regular',
            from: '2026-01-05',
            to: '2026-06-30',
            inputs: {},
            settings: {},
        },
    )
})
afterEach(() => {
    cleanup()
    backtest.close()
})
afterAll(() => mock.close())
const ready = () => waitFor(() => expect(backtest.state).toBe('ready'))

test('the inputs of the strategy change the test', async () => {
    const user = userEvent.setup()
    render(<StrategyFields test={backtest} strategies={[strategy, quiet]} />)
    await ready()
    const before = backtest.result?.trades.length
    const between = screen.getByRole('textbox', { name: 'Bars between' })
    await user.clear(between)
    expect(between.getAttribute('aria-invalid')).toBe('true')
    expect(backtest.inputs.barsBetween).toBe(5)
    await user.type(between, '10')
    expect(backtest.inputs.barsBetween).toBe(10)
    await user.selectOptions(screen.getByLabelText('Way'), 'short')
    await ready()
    expect(backtest.result?.trades.length).toBeLessThan(before ?? 0)
    expect(backtest.result?.trades[0]?.side).toBe('short')
    await user.click(screen.getByLabelText('Trade'))
    await ready()
    expect(backtest.result?.trades).toEqual([])
    await user.selectOptions(
        screen.getByRole('combobox', { name: 'Strategy' }),
        'Nothing',
    )
    expect(screen.queryByLabelText('Way')).toBeNull()
})

test('the settings change the test', async () => {
    const user = userEvent.setup()
    render(<TestFields test={backtest} />)
    const [sized] = screen.getAllByLabelText('Counted in')
    if (sized === undefined) {
        throw new Error('No size.')
    }
    await user.selectOptions(sized, 'quantity')
    await user.type(screen.getByLabelText('Size'), '0')
    expect(backtest.settings.size).toEqual({ quantity: 10 })
    await user.type(screen.getByLabelText('Slippage, in price steps'), '2')
    expect(backtest.settings.slippage).toBe(2)
    await ready()
    expect(backtest.result?.trades[0]?.quantity).toBe(10)
})

test('says that it is simulated, how far it is and what is wrong', async () => {
    render(
        <>
            <TestNotes test={backtest} />
            <TestProgress test={backtest} />
        </>,
    )
    expect(screen.getByText(SIMULATED_TEXT)).toBeTruthy()
    expect(screen.getByRole('progressbar').getAttribute('aria-label')).toBe(
        'Reading the bars',
    )
    await ready()
    backtest.change({
        ticker: { symbol: 'NONE', assetClass: 'us_equity', about: '' },
    })
    expect((await screen.findByRole('alert')).textContent).toMatch(
        /does not have this symbol/,
    )
})
