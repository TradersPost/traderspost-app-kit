import { PnlCalendar } from '@traderspost/react/analytics'
import { defineComponent } from '../component.ts'

export default defineComponent({
    name: 'P&L calendar',
    needs: ['results'],
    Component: ({ results }) => (
        <section style={{ padding: 14 }}>
            <PnlCalendar results={results} />
        </section>
    ),
})
