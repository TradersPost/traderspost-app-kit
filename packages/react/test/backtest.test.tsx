// @vitest-environment jsdom
// The parts of `@traderspost/react/backtest` on a real test and the mock.
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { defineStrategy } from '@traderspost/engine'
import { type Mock, startMock } from '@traderspost/mock'
import { Backtest, Study } from '@traderspost/runner'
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
    LuckChart,
    MeasureTables,
    MonthTable,
    OtherSymbols,
    PerformanceChart,
    RuleFields,
    StrategyFields,
    StudyPanel,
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
    await user.click(screen.getByRole('checkbox', { name: 'Trade' }))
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
    const [sized] = screen.getAllByLabelText('In')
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

test('the rules change the test', async () => {
    const user = userEvent.setup()
    render(<RuleFields test={backtest} />)
    await user.selectOptions(screen.getByLabelText('Trades'), 'short')
    expect(backtest.settings.rules).toEqual({ sides: 'short' })
    await ready()
    expect(backtest.result?.trades).toEqual([])
    await user.selectOptions(screen.getByLabelText('Trades'), 'both')
    const drawdown = screen.getByLabelText('Ends at a drawdown of %')
    await user.type(drawdown, '5')
    expect(backtest.settings.rules).toEqual({ drawdown: { percent: 5 } })
    await user.clear(drawdown)
    await user.type(drawdown, '0')
    expect(backtest.settings.rules).toEqual({})
    await user.type(screen.getByLabelText('Trades from'), '09:30')
    expect(backtest.settings.rules).toEqual({})
    await user.type(screen.getByLabelText('Out at'), '15:30')
    expect(backtest.settings.rules).toEqual({
        hours: { from: '09:30', to: '15:30' },
    })
    await user.click(screen.getByRole('checkbox', { name: /smaller bars/ }))
    expect(backtest.plan.isFine).toBe(true)
})

test('shows what there is to say about a test', async () => {
    const user = userEvent.setup()
    render(
        <>
            <PerformanceChart test={backtest} />
            <MeasureTables test={backtest} />
            <MonthTable test={backtest} />
            <LuckChart test={backtest} />
        </>,
    )
    await ready()
    const chart = await screen.findByRole('slider', {
        name: 'What the account was worth',
    })
    const last = chart.getAttribute('aria-valuetext')
    expect(last).toMatch(/2026: The strategy \$[\d,]+, Holding \$/)
    chart.focus()
    await user.keyboard('{ArrowLeft}')
    expect(chart.getAttribute('aria-valuetext')).not.toBe(last)
    expect(screen.getByRole('table', { name: 'The trades' })).toBeTruthy()
    expect(screen.getByText('Sortino ratio')).toBeTruthy()
    expect(screen.getByRole('rowheader', { name: '2026' })).toBeTruthy()
    expect(screen.getByText(/drawn again 1,000 times/)).toBeTruthy()
})

test('more symbols share the account', async () => {
    // The browser of the tests cannot.
    Element.prototype.scrollIntoView = () => {}
    const user = userEvent.setup()
    const MSFT = {
        symbol: 'MSFT',
        assetClass: 'us_equity',
        about: 'Microsoft',
    } as const
    render(
        <OtherSymbols
            test={backtest}
            account={{ name: 'Mine', feeds: [] } as never}
            find={async () => [
                MSFT,
                { symbol: 'ESH2027', assetClass: 'futures', about: '' },
            ]}
        />,
    )
    await user.type(screen.getByRole('combobox'), 'm')
    const [found, ...more] = await screen.findAllByRole('option')
    expect(more).toEqual([])
    await user.click(found as HTMLElement)
    expect(backtest.plan.others).toEqual([MSFT])
    await user.click(screen.getByRole('button', { name: 'Remove MSFT' }))
    expect(backtest.plan.others).toEqual([])
})

test('a study finds inputs, and one is used with a click', async () => {
    const user = userEvent.setup()
    const study = new Study(backtest)
    render(<StudyPanel study={study} />)
    await ready()
    // From half of 5 to twice it.
    await user.click(await screen.findByRole('button', { name: 'Try all 8' }))
    await waitFor(() => expect(study.tried).toHaveLength(8))
    const [use] = await screen.findAllByRole('button', { name: 'Use' })
    await user.click(use as HTMLElement)
    await waitFor(() =>
        expect(screen.getAllByRole('button', { name: 'Used' })).toHaveLength(1),
    )
    await ready()
    await user.click(screen.getByRole('button', { name: 'Look for mistakes' }))
    // It counts the bars, and so depends on how many there were before.
    expect(
        await screen.findByText(/first trades change with more bars/),
    ).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Walk forward' }))
    expect(
        await screen.findByRole('table', { name: 'Walking forward' }),
    ).toBeTruthy()
    study.close()
})
