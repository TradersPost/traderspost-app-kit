import { type AccountBook, keyOfPosition } from '@traderspost/accounts'
import {
    aboutText,
    amountText,
    priceText,
    sizeOf,
    typeOf,
} from '@traderspost/accounts/text'
import { changeText, rangeOf, type SymbolDetails } from '@traderspost/chart'
import {
    marketText,
    spreadFacts,
    symbolFacts,
    symbolText,
} from '@traderspost/chart/text'
import type { Order } from '@traderspost/sdk'
import { type ReactNode, useEffect, useId } from 'react'
import { CloseButton } from './Button.tsx'
import { Dialog } from './Dialog.tsx'
import { Details, Figures } from './Facts.tsx'
import { ACTIONS, cx, DOT, HEADER, HINT, PART, ROW } from './looks.ts'
import { Profit, Status } from './Money.tsx'
import { SideBadge } from './OrderHead.tsx'
import { Pending } from './Pending.tsx'
import { useStore } from './use-store.ts'

/** Ticks come faster than anyone reads. */
const DRAW_MS = 50

/** All there is to know of a symbol: its price as it moves, its day and its year, what it is, and what the account has in it. */
export function SymbolDialog({
    details,
    book,
    nameOf = typeOf,
    onOrder,
    onClose,
    children,
}: {
    details: SymbolDetails
    /** Of the account whose position and orders are shown. */
    book: AccountBook
    /** Says more of an order than its type, as that it is a stop loss. */
    nameOf?: (order: Order) => string
    /** Shows an order in it. */
    onOrder: (order: Order) => void
    onClose: () => void
    /** The buttons at the end, as to show its chart. */
    children?: ReactNode
}) {
    useStore(details, DRAW_MS)
    useEffect(() => details.open(), [details])
    const id = useId()
    const { price, change, days, isLoading, hasDays } = details
    const today = days.at(-1)
    /** What is not known is on its way, or there is none. */
    const orNone = (value: string | null) => value ?? (isLoading ? null : '–')
    const orNones = (facts: { name: string; value: string | null }[]) =>
        facts.map(({ name, value }) => ({ name, value: orNone(value) }))

    return (
        <Dialog
            id="symbol-details"
            aria-labelledby={id}
            aria-busy={isLoading}
            isLight
            onClose={onClose}
        >
            <header className={HEADER}>
                <h2
                    id={id}
                    className="tp:m-0 tp:text-[22px] tp:font-bold tp:[overflow-wrap:anywhere]"
                >
                    {details.symbol}
                </h2>
                <span
                    data-now={details.market}
                    className={cx(
                        DOT,
                        'tp:text-[13px] tp:text-muted-foreground tp:data-[now=open]:before:bg-up tp:data-[now=post]:before:bg-wait tp:data-[now=pre]:before:bg-wait',
                    )}
                >
                    {marketText(details)}
                </span>
                <CloseButton label="Close the symbol" onClick={onClose} />
            </header>
            <p className="tp:m-0 tp:text-muted-foreground">
                {symbolText(details) ?? <Pending width="26ch" />}
            </p>
            <p className="tp:mx-0 tp:mt-3.5 tp:mb-0 tp:flex tp:flex-wrap tp:items-baseline tp:gap-x-3 tp:gap-y-1 tp:tabular-nums">
                <strong className="tp:text-[32px]/[1.1] tp:tracking-[-0.02em]">
                    {orNone(price === null ? null : priceText(price)) ?? (
                        <Pending width="6ch" />
                    )}
                </strong>
                {price !== null && change !== null && change.before !== null ? (
                    <span data-way={change.way}>
                        {changeText({ ...change, price })}
                    </span>
                ) : (
                    isLoading && hasDays && <Pending width="13ch" />
                )}
            </p>
            <Figures figures={orNones(spreadFacts(details))} />
            {hasDays && (
                <>
                    <Range
                        name="Day"
                        range={rangeOf(
                            today === undefined ? [] : [today],
                            change?.isNextDay ? null : price,
                        )}
                        price={price}
                        orNone={orNone}
                    />
                    <Range
                        name="Year"
                        range={days.length > 1 ? rangeOf(days, price) : null}
                        price={price}
                        orNone={orNone}
                    />
                </>
            )}
            <Details details={orNones(symbolFacts(details))} />
            <Held
                details={details}
                book={book}
                nameOf={nameOf}
                onOrder={onOrder}
            />
            <div className={ACTIONS}>{children}</div>
        </Dialog>
    )
}

/** Where the price is between the lowest and the highest. */
function Range({
    name,
    range,
    price,
    orNone,
}: {
    name: string
    range: ReturnType<typeof rangeOf>
    price: number | null
    orNone: (value: string | null) => string | null
}) {
    const { low, high } = range ?? { low: null, high: null }
    const part =
        price === null || low === null || high === null || high === low
            ? null
            : (price - low) / (high - low)
    const end = (label: string, amount: number | null, className = '') => (
        <span className={className}>
            <span className={HINT}>{label} </span>
            {orNone(amount === null ? null : priceText(amount)) ?? (
                <Pending width="7ch" />
            )}
        </span>
    )

    return (
        <div className="tp:mt-2.5 tp:grid tp:grid-cols-[36px_minmax(7ch,auto)_1fr_minmax(7ch,auto)] tp:items-center tp:gap-2.5 tp:text-[13px] tp:tabular-nums">
            <span className="tp:text-muted-foreground">{name}</span>
            {end('Low', low)}
            <span
                className={cx(
                    'tp:relative tp:h-1 tp:rounded-xs',
                    part === null
                        ? 'tp:bg-border'
                        : 'tp:bg-linear-to-r tp:from-down tp:via-border tp:to-up',
                )}
            >
                {part !== null && (
                    <i
                        className="tp:absolute tp:top-1/2 tp:box-content tp:size-2.5 tp:-translate-1/2 tp:rounded-full tp:border-2 tp:border-solid tp:border-card tp:bg-foreground"
                        style={{
                            left: `${Math.min(1, Math.max(0, part)) * 100}%`,
                        }}
                    />
                )}
            </span>
            {end('High', high, 'tp:text-right')}
        </div>
    )
}

/** The position and the open orders in it. */
function Held({
    details,
    book,
    nameOf,
    onOrder,
}: {
    details: SymbolDetails
    book: AccountBook
    nameOf: (order: Order) => string
    onOrder: (order: Order) => void
}) {
    useStore(book, DRAW_MS)
    const key = keyOfPosition(details)
    const position = book.positions.get(key)
    const orders = book.working.filter(order => keyOfPosition(order) === key)

    return (
        (position !== undefined || orders.length > 0) && (
            <>
                <h3 className={PART}>In this account</h3>
                {position !== undefined && (
                    <p className={ROW}>
                        <span>
                            <SideBadge side={position.side} />{' '}
                            {amountText(position.quantity)}
                            {position.averageEntryPrice !== null && (
                                <span className="tp:text-muted-foreground">
                                    {' '}
                                    at {priceText(position.averageEntryPrice)}
                                </span>
                            )}
                        </span>
                        <Profit amount={book.profitOf(position)} />
                    </p>
                )}
                {orders.map(order => (
                    <button
                        key={order.id}
                        type="button"
                        className={`${ROW} tp:cursor-pointer tp:hover:border-edge`}
                        onClick={() => onOrder(order)}
                    >
                        <span>
                            <SideBadge side={order.side} /> {sizeOf(order)}
                            <span className="tp:text-muted-foreground">
                                {' '}
                                {aboutText(order, nameOf(order)).toLowerCase()}
                            </span>
                        </span>
                        <Status order={order} />
                    </button>
                ))}
            </>
        )
    )
}
