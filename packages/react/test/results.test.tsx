// @vitest-environment jsdom
// The parts of `@traderspost/react/analytics` on the real `Results` and the mock.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Results } from '@traderspost/analytics'
import { type Mock, startMock } from '@traderspost/mock'
import {
    type AnalyticsTrade,
    createClient,
    type TradersPostClient,
} from '@traderspost/sdk'
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest'
import {
    BreakdownBars,
    PnlCalendar,
    PnlCurve,
    QualityNote,
    ResultDialog,
    ResultFilters,
    ResultsTable,
    ResultTotals,
} from '../src/analytics.ts'
import './dialogs.ts'

let mock: Mock
let client: TradersPostClient

beforeAll(async () => {
    mock = await startMock()
    client = createClient({ baseUrl: mock.url, token: mock.token })
})
afterAll(() => mock.close())
afterEach(cleanup)

const ready = async (results: Results) => {
    await vi.waitFor(() => {
        for (const part of [
            'summary',
            'curve',
            'breakdown',
            'trades',
        ] as const) {
            expect(results[part].state).toBe('ready')
        }
    })

    return results
}
const ofRange = (range: 'last_60_days' | { from: string; to: string }) =>
    ready(new Results(client, { range }))

test('a filter that is chosen in the bars is shown, and can be taken off', async () => {
    const results = await ofRange('last_60_days')
    render(
        <>
            <ResultFilters results={results} accounts={[]} />
            <BreakdownBars results={results} />
        </>,
    )
    // Which symbols were traded depends on the day.
    const symbol = results.breakdown.now?.groups[0]?.key ?? ''
    fireEvent.click(screen.getByRole('button', { name: symbol }))
    expect(results.filters.symbol).toBe(symbol)
    fireEvent.click(
        screen.getByRole('button', { name: `Remove the filter ${symbol}` }),
    )

    expect(results.filters.symbol).toBeNull()
})

test('dates of your own are asked for when both are there and in order', async () => {
    const results = await ofRange('last_60_days')
    render(<ResultFilters results={results} accounts={[]} />)
    fireEvent.change(screen.getByLabelText('Range'), {
        target: { value: 'custom' },
    })
    fireEvent.change(screen.getByLabelText('From'), {
        target: { value: '2026-01-09' },
    })
    fireEvent.change(screen.getByLabelText('To'), {
        target: { value: '2026-01-05' },
    })
    expect(results.filters.range).toBe('last_60_days')
    fireEvent.change(screen.getByLabelText('To'), {
        target: { value: '2026-01-10' },
    })

    expect(results.filters.range).toEqual({
        from: '2026-01-09',
        to: '2026-01-10',
    })
})

test('the line is read with the arrow keys', async () => {
    const results = await ofRange('last_60_days')
    render(<PnlCurve results={results} />)
    const line = screen.getByRole('slider')
    const last = line.getAttribute('aria-valuetext')
    fireEvent.keyDown(line, { key: 'ArrowLeft' })

    expect(line.getAttribute('aria-valuetext')).not.toBe(last)
    expect(line.getAttribute('aria-valuetext')).toMatch(/^\w+ \d+: [+−]\$/)
})

test('a day of the calendar shows its trades, and only those', async () => {
    const results = await ofRange('last_60_days')
    const day = results.curve.now?.points.at(-1)?.period ?? ''
    results.setMonth(day.slice(0, 7))
    render(
        <>
            <PnlCalendar results={results} />
            <ResultsTable results={results} />
        </>,
    )
    const cells = await screen.findAllByRole('button', { name: /\d ?trades?$/ })
    fireEvent.click(cells.at(-1) ?? document.body)
    expect(results.day).toBe(day)
    await ready(results)
    const count = results.trades.now?.length

    expect(count).toBe(results.curve.now?.points.at(-1)?.tradeCount)
    fireEvent.click(
        screen.getByRole('button', { name: 'Show the whole range' }),
    )
    expect(results.day).toBeNull()
})

test('a range without trades says so, and shows no unknown numbers as money', async () => {
    const results = await ofRange({ from: '2020-01-01', to: '2020-01-31' })
    render(
        <>
            <ResultTotals results={results} />
            <PnlCurve results={results} />
            <ResultsTable results={results} />
        </>,
    )

    expect(screen.getByLabelText('Results').textContent).toContain('$0.00')
    expect(screen.getByText('No closed trades in this range.')).toBeDefined()
    expect(screen.getByText('No trades.')).toBeDefined()
})

test('a trade without a result says why, and no amount', async () => {
    const { data } = await client.analytics.listTrades({
        dateRange: 'last_60_days',
        limit: 1,
    })
    const [trade] = data
    render(
        <ResultDialog
            trade={
                {
                    ...trade,
                    netPnl: null,
                    grossPnl: null,
                    exitPrice: null,
                    exitNotFound: true,
                } as AnalyticsTrade
            }
            onClose={() => {}}
        />,
    )

    expect(screen.getByText('Exit not found')).toBeDefined()
    expect(screen.queryByRole('region', { name: 'Exit' })).toBeNull()
})

test('real money and paper together are pointed out', async () => {
    const results = await ofRange('last_60_days')
    render(<QualityNote results={results} />)

    expect(screen.getByText(/Real money and paper are together/)).toBeDefined()
})
