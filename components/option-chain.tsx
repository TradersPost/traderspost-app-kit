import { OptionChain } from '@traderspost/accounts'
import { Button, ChainDialog, useStore } from '@traderspost/react'
import { OrderForm, ReviewDialog } from '@traderspost/react/orders'
import { useState } from 'react'
import { defineComponent } from '../component.ts'

/** A press on a price fills in the order form. Nothing goes out before its review. */
export default defineComponent({
    name: 'Option chain',
    needs: ['orders', 'sdk', 'symbol'],
    Component({ orders, client, stream, account, book, symbol, price }) {
        const { ticket, trader, notice, allow } = orders
        const [chain, setChain] = useState<OptionChain | null>(null)
        useStore(notice)

        return (
            <section style={{ display: 'grid', gap: 12, padding: 14 }}>
                <Button
                    look="main"
                    onClick={() =>
                        setChain(
                            new OptionChain(client, stream, account, symbol),
                        )
                    }
                >
                    Options of {symbol.symbol}
                </Button>
                <OrderForm ticket={ticket} book={book} onAllow={allow} />
                <p role="status">{notice.text}</p>
                {chain !== null && (
                    <ChainDialog
                        chain={chain}
                        price={price}
                        onPick={(contract, side, at) => {
                            setChain(null)
                            ticket.trade(contract).then(() =>
                                ticket.set({
                                    side,
                                    ...(at !== '' && {
                                        type: 'limit',
                                        limit: at,
                                    }),
                                }),
                            )
                        }}
                        onClose={() => setChain(null)}
                    />
                )}
                <ReviewDialog confirmation={trader.confirmation} />
            </section>
        )
    },
})
