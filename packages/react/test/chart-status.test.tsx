// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { Store } from '@traderspost/accounts'
import type { TradingChart } from '@traderspost/chart'
import { afterEach, expect, test } from 'vitest'
import { useChartStatus } from '../src/chart.ts'

afterEach(cleanup)

function Status({ chart }: { chart: TradingChart }) {
    return <p role="status">{useChartStatus(chart)[0]}</p>
}

test('says that the past is replayed, and not whether the market is open now', () => {
    const replay = Object.assign(new Store(), { state: 'off' })
    const chart = {
        status: Object.assign(new Store(), { link: 'live' }),
        market: Object.assign(new Store(), {
            ticker: { assetClass: 'crypto' },
            isExtended: false,
        }),
        quote: new Store(),
        tools: { replay },
    } as unknown as TradingChart
    render(<Status chart={chart} />)
    expect(screen.getByRole('status').textContent).toBe('Live')

    act(() => {
        replay.state = 'on'
        replay.changed()
    })

    expect(screen.getByRole('status').textContent).toBe('Replay')
})
