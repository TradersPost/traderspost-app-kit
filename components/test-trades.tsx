import { useStore } from '@traderspost/react'
import { ResultsTable } from '@traderspost/react/analytics'
import { TestNotes, TestProgress } from '@traderspost/react/backtest'
import { defineComponent } from '../component.ts'

/** Each trade the test made. */
export default defineComponent({
    name: 'Test: trades',
    needs: ['test'],
    Component({ test }) {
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
