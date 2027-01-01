import { ResultTotals } from '@traderspost/react/analytics'
import { defineComponent } from '../component.ts'

export default defineComponent({
    name: 'Results',
    needs: ['results'],
    Component: ({ results }) => (
        <section style={{ padding: 14 }}>
            <ResultTotals results={results} />
        </section>
    ),
})
