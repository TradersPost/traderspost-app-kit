import { PnlCurve } from '@traderspost/react/analytics'
import { defineWidget } from '../widget.ts'

export default defineWidget({
    name: 'P&L curve',
    needs: ['results'],
    Widget: ({ results }) => (
        <section style={{ padding: 14 }}>
            <PnlCurve results={results} />
        </section>
    ),
})
