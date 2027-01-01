import {
    ChartGridView,
    ChartToolbar,
    GridSwitch,
} from '@traderspost/react/chart'
import { defineComponent } from '../component.ts'

/** Up to as many as fit, which can move together. */
export default defineComponent({
    name: 'Charts',
    needs: ['grid', 'symbol'],
    Component: ({ grid, find }) => (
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
