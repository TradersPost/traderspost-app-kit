import { BalanceStrip } from '@traderspost/react'
import { defineComponent } from '../component.ts'

export default defineComponent({
    name: 'Balance',
    needs: ['account'],
    Component: ({ book }) => (
        <section style={{ padding: 14 }}>
            <BalanceStrip book={book} />
        </section>
    ),
})
