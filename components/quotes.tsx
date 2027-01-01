import { useStore, WatchlistPanel } from '@traderspost/react'
import { defineComponent } from '../component.ts'

/** Symbols to keep an eye on. A click shows one in the pages beside it. */
export default defineComponent({
    name: 'Quotes',
    needs: ['account', 'prices', 'symbol'],
    Component({ book, prices, symbol, choose, find }) {
        useStore(book, 1000)

        return (
            <WatchlistPanel
                watchlist={prices}
                account={book.account}
                find={find}
                chosen={symbol}
                onSymbol={choose}
            />
        )
    },
})
