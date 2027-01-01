import { useStore } from '@traderspost/react'
import { ResultTotals } from '@traderspost/react/analytics'
import { TestNotes, TestProgress } from '@traderspost/react/backtest'
import { defineComponent } from '../component.ts'

/** The sums of the test. */
export default defineComponent({
    name: 'Test: results',
    needs: ['test'],
    Component({ test }) {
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
