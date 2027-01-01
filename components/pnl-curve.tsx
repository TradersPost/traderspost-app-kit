import { PnlCurve } from '@traderspost/react/analytics'
import { defineComponent } from '../component.ts'

export default defineComponent({
    name: 'P&L curve',
    needs: ['results'],
    Component: ({ results }) => (
        <section style={{ padding: 14 }}>
            <PnlCurve results={results} />
        </section>
    ),
})
