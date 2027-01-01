import { useStore } from '@traderspost/react'
import { OrderForm, ReviewDialog } from '@traderspost/react/orders'
import { defineWidget } from '../widget.ts'

/** Each order is shown once more before it goes out. */
export default defineWidget({
    name: 'Order form',
    needs: ['orders', 'symbol'],
    Widget({ orders: { ticket, trader, notice, allow }, book }) {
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
