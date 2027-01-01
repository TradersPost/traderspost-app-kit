import { OpenOrdersTable } from '@traderspost/react'
import { defineWidget } from '../widget.ts'

/** Those that still wait. It only shows them. */
export default defineWidget({
    name: 'Open orders',
    needs: ['account', 'symbol'],
    Widget: ({ book, choose }) => (
        <OpenOrdersTable
            book={book}
            onSymbol={({ symbol, assetClass }) =>
                choose({ symbol, assetClass, about: '' })
            }
        />
    ),
})
