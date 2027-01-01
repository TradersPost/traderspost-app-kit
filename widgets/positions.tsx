import { PositionsTable } from '@traderspost/react'
import { defineWidget } from '../widget.ts'

/** A click on a symbol shows it in the pages beside this one. */
export default defineWidget({
    name: 'Positions',
    needs: ['account', 'symbol'],
    Widget: ({ book, choose }) => (
        <PositionsTable
            book={book}
            onSymbol={({ symbol, assetClass }) =>
                choose({ symbol, assetClass, about: '' })
            }
        />
    ),
})
