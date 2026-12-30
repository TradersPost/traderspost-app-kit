import { expect, test } from 'vitest'
import { chartIn } from '../src/chart-kept.ts'

test('a chart nobody set up has candles and the volume', () => {
    expect(chartIn(null)).toEqual({
        style: 'candles',
        scale: 'price',
        scaleBefore: null,
        indicators: [{ type: 'volume' }],
        compared: [],
    })
})

test('someone who took the volume away does not get it back', () => {
    expect(chartIn({ indicators: [] }).indicators).toEqual([])
})

test('what makes no sense is left out', () => {
    const kept = chartIn({
        style: 'pie',
        scale: 3,
        indicators: [
            'sma',
            {},
            { type: 'sma', inputs: { length: 20, no: { a: 1 } }, isHidden: 1 },
            { source: 'plot(close)', language: 'pine', title: 'Mine' },
        ],
        compared: [
            { symbol: 'MSFT' },
            { symbol: 'QQQ', assetClass: 'us_equity' },
        ],
    })
    expect(kept).toEqual({
        style: 'candles',
        scale: 'price',
        scaleBefore: null,
        indicators: [
            { type: 'sma', inputs: { length: 20 }, isHidden: false },
            {
                source: 'plot(close)',
                language: 'pine',
                title: 'Mine',
                inputs: {},
                isHidden: false,
            },
        ],
        compared: [{ symbol: 'QQQ', assetClass: 'us_equity', inputs: {} }],
    })
})
