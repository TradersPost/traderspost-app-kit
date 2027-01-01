import { MetricList } from '@traderspost/react/analytics'
import { defineComponent } from '../component.ts'

export default defineComponent({
    name: 'Every number',
    needs: ['results'],
    Component: ({ results }) => (
        <section style={{ padding: 14 }}>
            <MetricList results={results} />
        </section>
    ),
})
