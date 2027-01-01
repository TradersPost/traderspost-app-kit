import { ChartStage, ChartToolbar } from '@traderspost/react/chart'
import { defineWidget } from '../widget.ts'

/** With your trades on it. It follows the symbol of the pages beside it. */
export default defineWidget({
    name: 'Chart',
    needs: ['chart', 'symbol'],
    Widget: ({ chart, find }) => (
        <section style={{ display: 'grid', height: '100%', minHeight: 260 }}>
            <ChartStage
                chart={chart}
                toolbar={<ChartToolbar chart={chart} find={find} />}
            />
        </section>
    ),
})
