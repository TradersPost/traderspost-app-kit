import { PositionsTable } from '@traderspost/react'
import { defineComponent } from '../component.ts'

/** A click on a symbol shows it in the pages beside this one. */
export default defineComponent({
    name: 'Positions',
    needs: ['account', 'symbol'],
    Component: ({ book, choose }) => (
        <PositionsTable
            book={book}
            onSymbol={({ symbol, assetClass }) =>
                choose({ symbol, assetClass, about: '' })
            }
        />
    ),
})
