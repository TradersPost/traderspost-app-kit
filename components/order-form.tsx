import { useStore } from '@traderspost/react'
import { OrderForm, ReviewDialog } from '@traderspost/react/orders'
import { defineComponent } from '../component.ts'

/** Each order is shown once more before it goes out. */
export default defineComponent({
    name: 'Order form',
    needs: ['orders', 'symbol'],
    Component({ orders: { ticket, trader, notice, allow }, book }) {
        useStore(notice)

        return (
            <section style={{ padding: 14 }}>
                <OrderForm ticket={ticket} book={book} onAllow={allow} />
                <p role="status">{notice.text}</p>
                <ReviewDialog confirmation={trader.confirmation} />
            </section>
        )
    },
})
