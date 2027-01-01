import { BreakdownBars } from '@traderspost/react/analytics'
import { defineWidget } from '../widget.ts'

export default defineWidget({
    name: 'P&L by symbol',
    needs: ['results'],
    Widget: ({ results }) => (
        <section style={{ padding: 14 }}>
            <BreakdownBars results={results} />
        </section>
    ),
})
