import { SymbolPicker, useStore } from '@traderspost/react'
import {
    RuleFields,
    StrategyFields,
    TestFields,
    TestProgress,
} from '@traderspost/react/backtest'
import { defineWidget } from '../widget.ts'

/** What is tried. Every widget of the test follows it. */
export default defineWidget({
    name: 'Test: setup',
    needs: ['test', 'symbol', 'account'],
    Widget({ test, strategies, book, find }) {
        useStore(test)

        return (
            <section style={{ display: 'grid', gap: 14, padding: 14 }}>
                <SymbolPicker
                    account={book.account}
                    symbol={test.plan.ticker.symbol}
                    find={find}
                    onPick={ticker => test.change({ ticker })}
                />
                <StrategyFields test={test} strategies={strategies} />
                <TestFields test={test} />
                <details>
                    <summary>Rules and costs</summary>
                    <RuleFields test={test} />
                </details>
                <TestProgress test={test} />
            </section>
        )
    },
})
