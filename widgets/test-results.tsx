import { useStore } from '@traderspost/react'
import { ResultTotals } from '@traderspost/react/analytics'
import { TestNotes, TestProgress } from '@traderspost/react/backtest'
import { defineWidget } from '../widget.ts'

/** The sums of the test. */
export default defineWidget({
    name: 'Test: results',
    needs: ['test'],
    Widget({ test }) {
        useStore(test)

        return (
            <section style={{ display: 'grid', gap: 12, padding: 14 }}>
                <TestProgress test={test} />
                {test.state !== 'failed' && (
                    <>
                        <ResultTotals results={test.results} />
                        <TestNotes test={test} />
                    </>
                )}
            </section>
        )
    },
})
