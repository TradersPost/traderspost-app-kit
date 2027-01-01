import { NumberField, PositionCard, useStore } from '@traderspost/react'
import { TapButtons, TapSwitch } from '@traderspost/react/orders'
import { useState } from 'react'
import { defineComponent } from '../component.ts'

/** Off until the person turns it on. From then on each tap sends at once. */
export default defineComponent({
    name: 'One-tap trading',
    needs: ['orders', 'symbol'],
    Component({ orders: { quick, notice, allow }, book, symbol }) {
        const [quantity, setQuantity] = useState('1')
        const [max, setMax] = useState('5')
        useStore(notice)
        useStore(book, 250)

        return (
            <section style={{ display: 'grid', gap: 12, padding: 14 }}>
                <PositionCard book={book} instrument={symbol} />
                {/* First, as the buttons do nothing before it, and a small place shows only the top. */}
                {book.hasAccount && (
                    <TapSwitch
                        quick={quick}
                        account={book.account}
                        instrument={symbol}
                        max={max}
                        onMax={setMax}
                        onArm={() => notice.say('')}
                        onAllow={allow}
                    />
                )}
                <NumberField
                    label="Quantity of each tap"
                    value={quantity}
                    onChange={({ target }) => setQuantity(target.value)}
                />
                <TapButtons
                    quick={quick}
                    account={book.account}
                    instrument={symbol}
                    quantity={quantity}
                />
                <p role="status">{notice.text}</p>
            </section>
        )
    },
})
