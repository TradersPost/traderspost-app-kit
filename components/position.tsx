import { PositionCard } from '@traderspost/react'
import { defineComponent } from '../component.ts'

export default defineComponent({
    name: 'Position',
    needs: ['account', 'symbol'],
    Component: ({ book, symbol }) => (
        <section style={{ padding: 14 }}>
            <PositionCard book={book} instrument={symbol} />
        </section>
    ),
})
