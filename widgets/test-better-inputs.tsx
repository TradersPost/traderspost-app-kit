import { StudyPanel, TestNotes } from '@traderspost/react/backtest'
import { defineWidget } from '../widget.ts'

/** Looks for better inputs, and tries them on prices they were not found with. */
export default defineWidget({
    name: 'Test: better inputs',
    needs: ['test'],
    Widget: ({ test, study }) => (
        <section style={{ display: 'grid', gap: 12, padding: 14 }}>
            <StudyPanel study={study} />
            <TestNotes test={test} />
        </section>
    ),
})
