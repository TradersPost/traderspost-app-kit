import { PositionCard } from '@traderspost/react'
import { defineWidget } from '../widget.ts'

export default defineWidget({
    name: 'Position',
    needs: ['account', 'symbol'],
    Widget: ({ book, symbol }) => (
        <section style={{ padding: 14 }}>
            <PositionCard book={book} instrument={symbol} />
        </section>
    ),
})
