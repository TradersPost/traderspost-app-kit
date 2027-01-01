import { PnlCalendar } from '@traderspost/react/analytics'
import { defineWidget } from '../widget.ts'

export default defineWidget({
    name: 'P&L calendar',
    needs: ['results'],
    Widget: ({ results }) => (
        <section style={{ padding: 14 }}>
            <PnlCalendar results={results} />
        </section>
    ),
})
