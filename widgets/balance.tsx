import { BalanceStrip } from '@traderspost/react'
import { defineWidget } from '../widget.ts'

export default defineWidget({
    name: 'Balance',
    needs: ['account'],
    Widget: ({ book }) => (
        <section style={{ padding: 14 }}>
            <BalanceStrip book={book} />
        </section>
    ),
})
