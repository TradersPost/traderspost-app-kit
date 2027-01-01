import { PastOrdersTable } from '@traderspost/react'
import { defineComponent } from '../component.ts'

export default defineComponent({
    name: 'Past orders',
    needs: ['history', 'symbol'],
    Component: ({ book, choose }) => (
        <PastOrdersTable
            book={book}
            onSymbol={({ symbol, assetClass }) =>
                choose({ symbol, assetClass, about: '' })
            }
        />
    ),
})
