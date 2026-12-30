import {
    type AccountBook,
    type Capabilities,
    type Instrument,
    isWorking,
    linkedTo,
} from '@traderspost/accounts'
import {
    aboutText,
    capitalized,
    filledText,
    momentText,
    orderFacts,
    orderHistory,
    priceOrNone,
} from '@traderspost/accounts/text'
import type { Trader } from '@traderspost/orders'
import { nameOf } from '@traderspost/orders/text'
import type { Order } from '@traderspost/sdk'
import { useId } from 'react'
import { AccountLine } from './AccountLine.tsx'
import { Button, CloseButton } from './Button.tsx'
import { Dialog } from './Dialog.tsx'
import { Details, Figures } from './Facts.tsx'
import { ACTIONS, HEADER, PART, ROW, TITLE } from './looks.ts'
import { Status } from './Money.tsx'
import { OrderHead } from './OrderHead.tsx'
import { useStore } from './use-store.ts'

/** All there is to know of an order, and what can still be done with it. It changes as the order does. */
export function OrderDialog({
    order: shown,
    book,
    trader,
    capabilities,
    onOrder,
    onSymbol,
    onEdit,
    onClose,
}: {
    order: Order
    book: AccountBook
    trader: Trader
    capabilities: Capabilities
    /** Shows one that belongs to it, as its stop loss. */
    onOrder: (order: Order) => void
    /** Shows what the order is for. Without it there is no button for that. */
    onSymbol?: (instrument: Pick<Instrument, 'symbol' | 'assetClass'>) => void
    /** Opens an `OrderEditor`. Without it there is no button for that. */
    onEdit?: (order: Order) => void
    onClose: () => void
}) {
    useStore(book)
    const id = useId()
    // The broker may have dropped it from its list by now.
    const order = book.orders.get(shown.id ?? '') ?? shown
    const { account } = book
    const isOpen = isWorking(order)
    const canEdit = isOpen && capabilities.editable(account, order).length > 0
    const linked = linkedTo(order, [...book.orders.values()])
    const hasFill = Number(order.filledQuantity) > 0
    const named = (one: Order) =>
        nameOf({ order: one, exit: trader.exitOf(one) })

    return (
        <Dialog id="order" aria-labelledby={id} isLight onClose={onClose}>
            <header className={HEADER}>
                <h2 id={id} className={TITLE}>
                    {named(order)} order
                </h2>
                <Status order={order} />
                <CloseButton label="Close the order" onClick={onClose} />
            </header>
            <AccountLine account={account} />
            <p className="tp-head">
                <OrderHead one={order} />
            </p>
            {onSymbol !== undefined && (
                <Button look="link" onClick={() => onSymbol(order)}>
                    About {order.symbol}
                </Button>
            )}
            {order.rejectReason && (
                <p className="tp:mx-0 tp:mt-3 tp:mb-0 tp:rounded-md tp:border-0 tp:border-l-3 tp:border-solid tp:border-down tp:bg-down/10 tp:px-3 tp:py-2.5 tp:[overflow-wrap:anywhere]">
                    {order.rejectReason}
                </p>
            )}
            <Figures
                figures={[
                    {
                        name: 'Filled',
                        value: hasFill ? filledText(order) : 'Nothing yet',
                    },
                    {
                        name: 'Average fill',
                        value: priceOrNone(order.averageFillPrice),
                    },
                ].slice(0, hasFill ? 2 : isOpen ? 1 : 0)}
            />
            <Details details={orderFacts(order)} />
            <h3 className={PART}>History</h3>
            <ol className="tp-history">
                {orderHistory(order).map(({ name, at }) => (
                    <li key={name}>
                        <span>{name}</span>
                        <time dateTime={at.toISOString()}>
                            {momentText(at)}
                        </time>
                    </li>
                ))}
            </ol>
            {linked.length > 0 && (
                <>
                    <h3 className={PART}>Orders with it</h3>
                    {linked.map(one => (
                        <button
                            key={one.id}
                            type="button"
                            className={`${ROW} tp:cursor-pointer tp:hover:border-edge`}
                            onClick={() => onOrder(one)}
                        >
                            <span>
                                {capitalized(one.side)}{' '}
                                {aboutText(one, named(one)).toLowerCase()}
                            </span>
                            <Status order={one} />
                        </button>
                    ))}
                </>
            )}
            <div className={ACTIONS}>
                {canEdit && onEdit !== undefined && (
                    <Button
                        size="large"
                        className="tp:flex-1"
                        onClick={() => onEdit(order)}
                    >
                        Edit
                    </Button>
                )}
                {isOpen && account.canTrade && (
                    <Button
                        size="large"
                        className="tp:flex-1"
                        onClick={() => trader.cancel(order)}
                    >
                        Cancel order
                    </Button>
                )}
            </div>
        </Dialog>
    )
}
