import { BreakdownBars } from '@traderspost/react/analytics'
import { defineComponent } from '../component.ts'

export default defineComponent({
    name: 'P&L by symbol',
    needs: ['results'],
    Component: ({ results }) => (
        <section style={{ padding: 14 }}>
            <BreakdownBars results={results} />
        </section>
    ),
})
