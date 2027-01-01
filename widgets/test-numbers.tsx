import { useStore } from '@traderspost/react'
import {
    MeasureTables,
    TestNotes,
    TestProgress,
} from '@traderspost/react/backtest'
import { defineWidget } from '../widget.ts'

/** Everything there is to say about the test. */
export default defineWidget({
    name: 'Test: all numbers',
    needs: ['test'],
    Widget({ test }) {
        useStore(test)

        return (
            <section style={{ display: 'grid', gap: 12, padding: 14 }}>
                <TestProgress test={test} />
                {test.state !== 'failed' && (
                    <>
                        <MeasureTables test={test} />
                        <TestNotes test={test} />
                    </>
                )}
            </section>
        )
    },
})
