import { SignalSettings, SignalToasts } from '@traderspost/react'
import { defineComponent } from '../component.ts'

/** Says it when an order fills, as long as this is open. */
export default defineComponent({
    name: 'Fill alerts',
    needs: ['signals', 'symbol'],
    Component: ({ signals, choose }) => (
        <section style={{ padding: 14 }}>
            <SignalSettings signals={signals} />
            <SignalToasts
                signals={signals}
                onSymbol={({ symbol, assetClass }) =>
                    choose({ symbol, assetClass, about: '' })
                }
            />
        </section>
    ),
})
