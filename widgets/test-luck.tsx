import { useStore } from '@traderspost/react'
import { LuckChart, TestNotes, TestProgress } from '@traderspost/react/backtest'
import { defineWidget } from '../widget.ts'

/** How differently the same trades could have come out. */
export default defineWidget({
    name: 'Test: luck',
    needs: ['test'],
    Widget({ test }) {
        useStore(test)

        return (
            <section style={{ display: 'grid', gap: 12, padding: 14 }}>
                <TestProgress test={test} />
                {test.state !== 'failed' && (
                    <>
                        <LuckChart test={test} />
                        <TestNotes test={test} />
                    </>
                )}
            </section>
        )
    },
})
