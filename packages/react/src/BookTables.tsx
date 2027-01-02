import {
    type AccountBook,
    type HeldPosition,
    type Instrument,
    keyOfPosition,
} from '@traderspost/accounts'
import {
    type Column,
    EMPTY_TEXTS,
    openOrderColumns,
    pastOrderColumns,
    positionColumns,
    unreadText,
} from '@traderspost/accounts/text'
import type { Order } from '@traderspost/sdk'
import { cn } from 'cn'
import type { ReactNode } from 'react'
import { Button } from './Button.tsx'
import { HINT, WAY } from './looks.ts'
import { Status } from './Money.tsx'
import { Pending } from './Pending.tsx'
import { Table, type TableColumn } from './Table.tsx'
import { useStore } from './use-store.ts'

/** Ticks come faster than anyone reads. */
const DRAW_MS = 50

type Named = Pick<Instrument, 'symbol' | 'assetClass'>

interface ListProps<Row> {
    book: AccountBook
    /** The symbol of a row is a button with it, to show that one. */
    onSymbol?: (instrument: Named) => void
    /** A click on a row. Put a button in `actions` that does the same, for a keyboard. */
    onOpen?: (row: Row) => void
    /** The buttons at the end of a row. */
    actions?: (row: Row) => ReactNode
}

/** What the account holds, with the profit as the price moves. */
export function PositionsTable({ book, ...list }: ListProps<HeldPosition>) {
    useStore(book, DRAW_MS)

    return (
        <List
            {...list}
            book={book}
            label="Positions"
            empty="positions"
            columns={positionColumns(book)}
            rows={[...book.positions.values()].sort((a, b) =>
                a.symbol.localeCompare(b.symbol),
            )}
            keyOfRow={keyOfPosition}
        />
    )
}

/** The orders that work, the newest first. */
export function OpenOrdersTable({
    book,
    nameOf,
    ...list
}: ListProps<Order> & {
    /** Says more of an order than its type, as that it is a stop loss: the `nameOf` of a `Trader`. */
    nameOf?: (order: Order) => string
}) {
    useStore(book, DRAW_MS)

    return (
        <List
            {...list}
            book={book}
            label="Open orders"
            empty="open"
            columns={openOrderColumns(nameOf)}
            rows={book.working}
            keyOfRow={idOf}
        />
    )
}

/** The orders that are over, the newest first. */
export function PastOrdersTable({ book, ...list }: ListProps<Order>) {
    useStore(book, DRAW_MS)

    return (
        <List
            {...list}
            book={book}
            label="Closed orders"
            empty="past"
            columns={pastOrderColumns()}
            rows={book.past}
            keyOfRow={idOf}
        />
    )
}

const idOf = ({ id }: Order) => id ?? ''

function List<Row extends Named>({
    book,
    label,
    empty,
    columns,
    rows,
    keyOfRow,
    onSymbol,
    onOpen,
    actions,
}: ListProps<Row> & {
    label: string
    empty: keyof typeof EMPTY_TEXTS
    columns: Column<Row>[]
    rows: Row[]
    keyOfRow: (row: Row) => string
}) {
    if (rows.length === 0) {
        return <Nothing book={book} empty={empty} />
    }

    return (
        <Table
            label={label}
            rows={rows}
            keyOfRow={keyOfRow}
            {...(onOpen === undefined ? {} : { onOpen })}
            columns={[
                ...columns.map(
                    (column): TableColumn<Row> => ({
                        name: column.name,
                        isNumber: column.isNumber ?? false,
                        cell: row => (
                            <Cell
                                column={column}
                                row={row}
                                onSymbol={onSymbol}
                            />
                        ),
                    }),
                ),
                ...(actions === undefined
                    ? []
                    : [
                          {
                              name: '',
                              cell: (row: Row) => (
                                  <span className="tp:inline-flex tp:gap-1.5 tp:align-middle">
                                      {actions(row)}
                                  </span>
                              ),
                          },
                      ]),
            ]}
        />
    )
}

function Cell<Row extends Named>({
    column: { name, isNumber = false, text, way, more },
    row,
    onSymbol,
}: {
    column: Column<Row>
    row: Row
    onSymbol: ListProps<Row>['onSymbol']
}) {
    if (name === 'Symbol') {
        const { symbol } = row

        return onSymbol === undefined ? (
            <strong>{symbol}</strong>
        ) : (
            <Button
                look="link"
                className="tp:font-bold tp:not-hover:text-foreground"
                aria-label={`${symbol}: Show the chart of ${symbol}`}
                onClick={() => onSymbol(row)}
            >
                {symbol}
            </Button>
        )
    }
    const said = more?.(row) ?? ''
    const isStatus = name === 'Status' && 'status' in row

    return (
        <span
            className={cn(WAY, name === 'Side' && 'tp:font-semibold')}
            data-way={way?.(row)}
        >
            {isStatus ? <Status order={row as unknown as Order} /> : text(row)}
            {said !== '' && (
                <span
                    title={isNumber ? undefined : said}
                    className={
                        isNumber
                            ? 'tp:ml-2 tp:inline-block tp:min-w-[5.2em] tp:opacity-80 tp:max-phone:ml-1.5 tp:max-phone:min-w-0'
                            : 'tp:ml-2 tp:inline-block tp:max-w-[28em] tp:overflow-hidden tp:align-bottom tp:text-ellipsis tp:text-muted-foreground tp:max-phone:ml-0 tp:max-phone:block tp:max-phone:max-w-[45vw] tp:max-phone:whitespace-normal'
                    }
                >
                    {said}
                </span>
            )}
        </span>
    )
}

/** In place of a list with nothing in it: that it is on its way, that it could not be read, or that there is nothing. */
function Nothing({
    book,
    empty,
}: {
    book: AccountBook
    empty: keyof typeof EMPTY_TEXTS
}) {
    if (book.read === 'loading') {
        return (
            <div aria-busy>
                <span className={HINT}>Loading</span>
                {['9ch', '7ch', '8ch'].map(width => (
                    <p
                        key={width}
                        className="tp:m-0 tp:flex tp:h-9 tp:items-center tp:justify-between tp:border-0 tp:border-b tp:border-solid tp:border-border tp:px-3"
                    >
                        <Pending width={width} />
                        <Pending width="4ch" />
                        <Pending width="7ch" />
                        <Pending width="7ch" />
                    </p>
                ))}
            </div>
        )
    }
    const [title, hint] = EMPTY_TEXTS[empty]
    const isFailed = book.read === 'failed'

    return (
        <div className="tp:grid tp:gap-1 tp:p-6 tp:text-center tp:text-muted-foreground">
            {!isFailed && (
                <strong className="tp:text-foreground">{title}</strong>
            )}
            <p className="tp:m-0 tp:text-balance">
                {isFailed ? unreadText(book.error, book.account) : hint}
            </p>
            {isFailed && (
                <p className="tp:m-0">
                    <Button look="link" onClick={() => book.load()}>
                        Try again
                    </Button>
                </p>
            )}
        </div>
    )
}
