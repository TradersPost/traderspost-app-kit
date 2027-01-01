import { PastOrdersTable } from '@traderspost/react'
import { defineWidget } from '../widget.ts'

export default defineWidget({
    name: 'Past orders',
    needs: ['history', 'symbol'],
    Widget: ({ book, choose }) => (
        <PastOrdersTable
            book={book}
            onSymbol={({ symbol, assetClass }) =>
                choose({ symbol, assetClass, about: '' })
            }
        />
    ),
})
