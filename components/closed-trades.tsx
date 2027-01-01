import { ResultsTable } from '@traderspost/react/analytics'
import { defineComponent } from '../component.ts'

export default defineComponent({
    name: 'Closed trades',
    needs: ['results'],
    Component: ({ results }) => (
        <section style={{ padding: 14 }}>
            <ResultsTable results={results} />
        </section>
    ),
})
