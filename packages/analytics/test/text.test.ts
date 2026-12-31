import type {
    AnalyticsDataQuality,
    AnalyticsMetrics,
    AnalyticsTrade,
} from '@traderspost/sdk'
import { expect, test } from 'vitest'
import { NO_FILTERS } from '../src/results.ts'
import {
    allMetrics,
    durationText,
    filterTexts,
    mainMetrics,
    periodText,
    qualityTexts,
    rangeText,
    rateText,
    resultText,
    shortResult,
    unknownText,
} from '../src/text.ts'

test('a result has its sign, and one that is not known is not zero', () => {
    expect(resultText('1234.5')).toBe('+$1,234.50')
    expect(resultText('-3')).toBe('−$3.00')
    expect(resultText(null)).toBe('–')
    expect(shortResult(1_234)).toBe('+$1.2K')
    expect(shortResult(-87.6)).toBe('−$88')
    expect(shortResult(-0.4)).toBe('−$0.40')
    expect(shortResult(0)).toBe('$0')
    expect(rateText('0.5432')).toBe('54.3%')
})

test.each([
    ['0', '0s'],
    ['59', '59s'],
    ['3900', '1h 5m'],
    ['90061', '1d 1h'],
    ['86460', '1d'],
    [null, '–'],
])('%s seconds are %s', (seconds, text) => {
    expect(durationText(seconds)).toBe(text)
})

test('days are those of TradersPost, wherever the person is', () => {
    expect(rangeText({ from: '2026-01-05', to: '2026-01-05' })).toBe('Jan 5')
    expect(rangeText({ from: '2026-01-05', to: '2026-02-01' })).toBe(
        'Jan 5 to Feb 1',
    )
    expect(rangeText('last_30_days')).toBe('Last 30 days')
    expect(periodText('2026-01-31')).toBe('Jan 31')
    expect(periodText('2026-01-31 14:00:00')).toBe('2 PM')
})

test('each filter that is on says what takes it off', () => {
    expect(filterTexts(NO_FILTERS)).toEqual([])
    expect(
        filterTexts({ ...NO_FILTERS, symbol: 'AAPL', side: 'sell' }),
    ).toEqual([
        { text: 'AAPL', off: { symbol: null } },
        { text: 'Short', off: { side: null } },
    ])
})

test('a trade without a result says why', () => {
    const trade = {
        netPnl: null,
        settlementPending: false,
        exitNotFound: false,
    } as AnalyticsTrade

    expect(unknownText(trade)).toBe('Open')
    expect(unknownText({ ...trade, exitNotFound: true })).toBe('Exit not found')
    expect(unknownText({ ...trade, netPnl: '0' })).toBe('')
})

test('what is missing from the numbers is said, by account', () => {
    const connection = {
        connectionAccountId: 'one',
        mode: 'live',
        refreshAvailability: 'available',
        brokerSupport: { notSupported: null, assetClasses: '', knownGaps: [] },
        tradovateRefresh: null,
        pendingSettlementCount: 0,
        exitNotFoundCount: 0,
        executionEvidenceHoldCount: 0,
        packageHistoryHoldCount: 0,
        executionEvidenceRead: null,
        symbolsWithoutHistory: [],
        symbolsAwaitingStartingPoint: [],
        positionsWithoutSavedOrders: [],
        startingPointsToConfirm: [],
    }
    const quality = {
        incompleteFeesCount: 0,
        hasUnknownFees: false,
        zeroFeesUnknown: false,
        unpricedTradesCount: 0,
        connections: [connection],
    } as AnalyticsDataQuality
    const accounts = [{ id: 'one', mode: 'live', label: 'My futures' }] as never

    expect(qualityTexts(quality)).toEqual([])
    expect(
        qualityTexts(
            {
                ...quality,
                hasUnknownFees: true,
                unpricedTradesCount: 1,
                connections: [
                    {
                        ...connection,
                        symbolsWithoutHistory: ['ESH2027', 'NQH2027'],
                    },
                ],
            } as AnalyticsDataQuality,
            accounts,
        ),
    ).toEqual([
        '1 trade is left out, as a price is missing.',
        'My futures: not all trades of ESH2027 and NQH2027 are counted.',
        'Some fees are not known, so the net P&L can be too high.',
    ])
})

test('an average of no trades is not known, and next to no losses make no number of millions', () => {
    const valuesOf = (metrics: Partial<AnalyticsMetrics>) =>
        Object.fromEntries(
            [
                ...mainMetrics(metrics as AnalyticsMetrics),
                ...allMetrics(metrics as AnalyticsMetrics).flatMap(
                    group => group.metrics,
                ),
            ].map(({ name, value }) => [name, value]),
        )
    const none = {
        tradeCount: 0,
        winCount: 0,
        lossCount: 0,
        winRate: '0',
        avgWin: '0',
        avgLoss: '0',
        largestLoss: '0',
        profitFactor: null,
        bestTradingHour: null,
        worstTradingHour: null,
    }

    expect(valuesOf(none)).toMatchObject({
        'Win rate': '–',
        'Average win': '–',
        'Average loss': '–',
        'Largest loss': '–',
        Won: '0',
        'Profit factor': '–',
    })
    expect(
        valuesOf({
            ...none,
            tradeCount: 2,
            winCount: 2,
            winRate: '1',
            avgWin: '5',
            profitFactor: '7993530',
        }),
    ).toMatchObject({
        'Win rate': '100.0%',
        'Average win': '+$5.00',
        'Average loss': '–',
        'Profit factor': 'Over 1,000',
    })
})
