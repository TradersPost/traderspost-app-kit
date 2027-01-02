import { defineStrategy, type Strategy } from '../src/index.ts'
import { atr, cross, ema, sma } from '../src/indicators.ts'

export const averages: Strategy = defineStrategy({
    name: 'Averages',
    inputs: {
        fast: { kind: 'number', default: 5, min: 1 },
        slow: { kind: 'number', default: 20, min: 1 },
    },
    settings: { size: { percentOfEquity: 50 } },
    start({ inputs, orders }) {
        const fast = ema(inputs.fast)
        const slow = sma(inputs.slow)
        const range = atr(14)
        const crossed = cross()

        return bar => {
            const usual = range.next(bar)
            const went = crossed.next(
                fast.next(bar.close),
                slow.next(bar.close),
            )
            if (went === 'up') {
                orders.enter('long', { stopLoss: { points: 2 * usual } })
            } else if (went === 'down') {
                orders.close()
            }
        }
    },
}) as Strategy

/** The workers have another one of this name. */
export const broken: Strategy = { ...averages, name: 'Another one' }
