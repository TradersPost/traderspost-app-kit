import { ResultsTable } from '@traderspost/react/analytics'
import { defineWidget } from '../widget.ts'

export default defineWidget({
    name: 'Closed trades',
    needs: ['results'],
    Widget: ({ results }) => (
        <section style={{ padding: 14 }}>
            <ResultsTable results={results} />
        </section>
    ),
})
