import { useStore } from '@traderspost/react'
import {
    PerformanceChart,
    TestNotes,
    TestProgress,
} from '@traderspost/react/backtest'
import { defineComponent } from '../component.ts'

/** How the money of the test went. */
export default defineComponent({
    name: 'Test: performance',
    needs: ['test'],
    Component({ test }) {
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
