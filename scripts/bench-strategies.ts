// The strategies of `npm run bench`, for the page and for its workers.
import type * as Engine from '../packages/engine/src/index.ts'
import type * as Indicators from '../packages/engine/src/indicators.ts'

export function strategiesOf(
    { defineStrategy }: typeof Engine,
    { atr, cross, ema, rsi, sma }: typeof Indicators,
) {
    /** The usual one: two averages, RSI, a stop and a target. */
    const usual = defineStrategy({
        name: 'Two averages',
        inputs: {
            fast: { kind: 'number', default: 20, min: 1 },
            slow: { kind: 'number', default: 50, min: 1 },
        },
        settings: {
            size: { percentOfEquity: 25 },
            commission: { perOrder: 1 },
            slippage: 1,
        },
        start({ inputs, orders }) {
            const fast = ema(inputs.fast)
            const slow = ema(inputs.slow)
            const strength = rsi(14)
            const range = atr(14)
            const crossed = cross()

            return bar => {
                const usually = range.next(bar)
                const strong = strength.next(bar.close)
                const went = crossed.next(
                    fast.next(bar.close),
                    slow.next(bar.close),
                )
                if (went === 'up' && strong < 70) {
                    orders.enter('long', {
                        stopLoss: { points: 2 * usually },
                        takeProfit: { points: 3 * usually },
                    })
                } else if (went === 'down' && strong > 30) {
                    orders.enter('short', {
                        stopLoss: { points: 2 * usually },
                        takeProfit: { points: 3 * usually },
                    })
                }
            }
        },
    })

    /** Much work for the engine: long simple averages, a stop that follows, and limits that are given again at each bar. */
    const busy = defineStrategy({
        name: 'Busy',
        settings: {
            size: { quantity: 10 },
            commission: { percent: 0.01 },
            entries: 3,
            rules: {
                dayLoss: { percent: 2 },
                hours: { from: '09:30', to: '15:55' },
            },
            timezone: 'America/New_York',
        },
        start(desk) {
            const calm = sma(200)
            const range = atr(14)

            return bar => {
                const middle = calm.next(bar.close)
                const usually = range.next(bar)
                if (bar.close > middle) {
                    desk.orders.enter('long', {
                        limit: bar.close - usually,
                        trail: { by: { points: 2 * usually } },
                        bars: 5,
                    })
                } else if (desk.position.side !== null) {
                    desk.orders.close()
                }
            }
        },
    })

    return { usual, busy }
}
