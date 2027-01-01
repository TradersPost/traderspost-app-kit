import { useStore } from '@traderspost/react'
import { ResultsTable } from '@traderspost/react/analytics'
import { TestNotes, TestProgress } from '@traderspost/react/backtest'
import { defineWidget } from '../widget.ts'

/** Each trade the test made. */
export default defineWidget({
    name: 'Test: trades',
    needs: ['test'],
    Widget({ test }) {
        useStore(test)

        return (
            <section style={{ display: 'grid', gap: 12, padding: 14 }}>
                <TestProgress test={test} />
                {test.state !== 'failed' && (
                    <>
                        <ResultsTable results={test.results} />
                        <TestNotes test={test} />
                    </>
                )}
            </section>
        )
    },
})
