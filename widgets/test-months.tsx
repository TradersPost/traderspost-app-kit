import { useStore } from '@traderspost/react'
import {
    MonthTable,
    TestNotes,
    TestProgress,
} from '@traderspost/react/backtest'
import { defineWidget } from '../widget.ts'

/** What each month of the test made. */
export default defineWidget({
    name: 'Test: months',
    needs: ['test'],
    Widget({ test }) {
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
