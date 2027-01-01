import {
    Button,
    OpenOrdersTable,
    PositionsTable,
    useStore,
} from '@traderspost/react'
import { ReviewDialog } from '@traderspost/react/orders'
import { defineComponent } from '../component.ts'

/** The positions and the orders that wait, each with a button to get out. */
export default defineComponent({
    name: 'Close and cancel',
    needs: ['orders', 'symbol'],
    Component({ orders: { trader, notice }, book, choose }) {
        useStore(book, 250)
        useStore(notice)
        const { canTrade } = book.account

        return (
            <section style={{ display: 'grid', gap: 12 }}>
                <PositionsTable
                    book={book}
                    onSymbol={one => choose({ ...one, about: '' })}
                    actions={position =>
                        canTrade && (
                            <Button
                                size="small"
                                aria-label={`Close ${position.symbol}`}
                                onClick={() => trader.close(position)}
                            >
                                Close
                            </Button>
                        )
                    }
                />
                <OpenOrdersTable
                    book={book}
                    onSymbol={one => choose({ ...one, about: '' })}
                    actions={order =>
                        canTrade && (
                            <Button
                                size="small"
                                aria-label={`Cancel ${order.symbol}`}
                                onClick={() => trader.cancel(order)}
                            >
                                Cancel
                            </Button>
                        )
                    }
                />
                <p role="status">{notice.text}</p>
                <ReviewDialog confirmation={trader.confirmation} />
            </section>
        )
    },
})
