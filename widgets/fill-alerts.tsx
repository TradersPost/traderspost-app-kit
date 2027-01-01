import { SignalSettings, SignalToasts } from '@traderspost/react'
import { defineWidget } from '../widget.ts'

/** Says it when an order fills, as long as this is open. */
export default defineWidget({
    name: 'Fill alerts',
    needs: ['signals', 'symbol'],
    Widget: ({ signals, choose }) => (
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
