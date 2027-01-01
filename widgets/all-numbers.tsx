import { MetricList } from '@traderspost/react/analytics'
import { defineWidget } from '../widget.ts'

export default defineWidget({
    name: 'Every number',
    needs: ['results'],
    Widget: ({ results }) => (
        <section style={{ padding: 14 }}>
            <MetricList results={results} />
        </section>
    ),
})
