import { useStore } from '@traderspost/react'
import {
    MonthTable,
    TestNotes,
    TestProgress,
} from '@traderspost/react/backtest'
import { defineComponent } from '../component.ts'

/** What each month of the test made. */
export default defineComponent({
    name: 'Test: months',
    needs: ['test'],
    Component({ test }) {
        useStore(test)

        return (
            <section style={{ display: 'grid', gap: 12, padding: 14 }}>
                <TestProgress test={test} />
                {test.state !== 'failed' && (
                    <>
                        <MonthTable test={test} />
                        <TestNotes test={test} />
                    </>
                )}
            </section>
        )
    },
})
