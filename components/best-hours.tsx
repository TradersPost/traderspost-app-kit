import { HourBars } from '@traderspost/react/analytics'
import { defineComponent } from '../component.ts'

export default defineComponent({
    name: 'Best hours',
    needs: ['results'],
    Component: ({ results }) => (
        <section style={{ padding: 14 }}>
            <HourBars results={results} />
        </section>
    ),
})
