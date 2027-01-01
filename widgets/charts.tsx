import {
    ChartGridView,
    ChartToolbar,
    GridSwitch,
} from '@traderspost/react/chart'
import { defineWidget } from '../widget.ts'

/** Up to as many as fit, which can move together. */
export default defineWidget({
    name: 'Charts',
    needs: ['grid', 'symbol'],
    Widget: ({ grid, find }) => (
        <section style={{ display: 'grid', height: '100%', minHeight: 320 }}>
            <ChartGridView
                grid={grid}
                toolbar={active => (
                    <ChartToolbar chart={active} find={find}>
                        <GridSwitch grid={grid} />
                    </ChartToolbar>
                )}
            />
        </section>
    ),
})
