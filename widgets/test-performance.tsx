import { useStore } from '@traderspost/react'
import {
    PerformanceChart,
    TestNotes,
    TestProgress,
} from '@traderspost/react/backtest'
import { defineWidget } from '../widget.ts'

/** How the money of the test went. */
export default defineWidget({
    name: 'Test: performance',
    needs: ['test'],
    Widget({ test }) {
        useStore(test)

        return (
            <section style={{ display: 'grid', gap: 12, padding: 14 }}>
                <TestProgress test={test} />
                {test.state !== 'failed' && (
                    <>
                        <PerformanceChart test={test} />
                        <TestNotes test={test} />
                    </>
                )}
            </section>
        )
    },
})
