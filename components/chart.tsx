import { ChartStage, ChartToolbar } from '@traderspost/react/chart'
import { defineComponent } from '../component.ts'

/** With your trades on it. It follows the symbol of the pages beside it. */
export default defineComponent({
    name: 'Chart',
    needs: ['chart', 'symbol'],
    Component: ({ chart, find }) => (
        <section style={{ display: 'grid', height: '100%', minHeight: 260 }}>
            <ChartStage
                chart={chart}
                toolbar={<ChartToolbar chart={chart} find={find} />}
            />
        </section>
    ),
})
