import { ticksOf } from '@traderspost/analytics'
import { type Luck, luckInPieces, luckOf } from '@traderspost/engine'
import type { Backtest } from '@traderspost/runner'
import { luckText } from '@traderspost/runner/text'
import { cn } from 'cn'
import { useEffect, useMemo, useState } from 'react'
import { amountIn } from './amounts.ts'
import { Plot } from './Plot.tsx'
import { useStore } from './use-store.ts'

/** With fewer trades it says nothing. */
const FEWEST = 10
/** With more it is worked out in small pieces, so that the page does not stand still. */
const MANY = 1_500

/** How differently the same trades could have come out: drawn again a thousand times, half of the runs are in the inner band and 9 of 10 in the outer one. */
export function LuckChart({
    test,
    className = '',
}: {
    test: Backtest
    className?: string
}) {
    useStore(test)
    const { result } = test
    const hasFew = result === null || result.trades.length < FEWEST
    const isQuick = !hasFew && result.trades.length < MANY
    const quick = useMemo(
        () => (isQuick ? luckOf(result) : null),
        [isQuick, result],
    )
    const [slow, setSlow] = useState<Luck | null>(null)
    useEffect(() => {
        if (hasFew || isQuick) {
            return
        }
        const stop = new AbortController()
        luckInPieces(result, { signal: stop.signal }).then(
            luck => {
                if (!stop.signal.aborted) {
                    setSlow(luck)
                }
            },
            () => {},
        )

        return () => stop.abort()
    }, [hasFew, isQuick, result])
    // That of the test before stays until the next one is there.
    const luck = isQuick ? quick : slow
    if (!hasFew && luck === null) {
        return (
            <section
                aria-label="Luck"
                className={cn('tp-performance', className)}
            >
                <div className="tp-plot" />
            </section>
        )
    }
    if (hasFew || luck === null) {
        return (
            <p className={cn('tp-study-text', className)}>
                There are too few trades to tell.
            </p>
        )
    }
    const { paths } = luck
    const of = (mark: 5 | 25 | 50 | 75 | 95) => paths.map(one => one[mark])

    return (
        <section aria-label="Luck" className={cn('tp-performance', className)}>
            <p className="tp-study-text">{luckText(luck)}</p>
            <ul className="tp-legend">
                <li data-line="account">The middle</li>
                <li data-line="inner">Half of the runs</li>
                <li data-line="outer">9 of 10 runs</li>
            </ul>
            <Plot
                label="What the account could have been worth"
                xs={paths.map(({ trade }) => trade)}
                panes={[
                    {
                        share: 1,
                        ticks: ticksOf(Math.min(...of(5)), Math.max(...of(95))),
                        textOf: value => amountIn(value),
                        bands: [
                            { name: 'outer', high: of(95), low: of(5) },
                            { name: 'inner', high: of(75), low: of(25) },
                        ],
                        lines: [{ name: 'account', values: of(50) }],
                    },
                ]}
                ends={['Start', `Trade ${paths.at(-1)?.trade ?? 0}`]}
                noteOf={index => {
                    const path = paths[index]

                    return path === undefined
                        ? null
                        : {
                              title:
                                  path.trade === 0
                                      ? 'Start'
                                      : `After trade ${path.trade}`,
                              rows: [
                                  ['1 of 20 above', amountIn(path[95], true)],
                                  ['Middle', amountIn(path[50], true)],
                                  ['1 of 20 below', amountIn(path[5], true)],
                              ],
                          }
                }}
            />
        </section>
    )
}
