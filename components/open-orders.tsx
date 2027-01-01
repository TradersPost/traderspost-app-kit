import { OpenOrdersTable } from '@traderspost/react'
import { defineComponent } from '../component.ts'

/** Those that still wait. It only shows them. */
export default defineComponent({
    name: 'Open orders',
    needs: ['account', 'symbol'],
    Component: ({ book, choose }) => (
        <OpenOrdersTable
            book={book}
            onSymbol={({ symbol, assetClass }) =>
                choose({ symbol, assetClass, about: '' })
            }
        />
    ),
})
