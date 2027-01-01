import { HourBars } from '@traderspost/react/analytics'
import { defineWidget } from '../widget.ts'

export default defineWidget({
    name: 'Best hours',
    needs: ['results'],
    Widget: ({ results }) => (
        <section style={{ padding: 14 }}>
            <HourBars results={results} />
        </section>
    ),
})
