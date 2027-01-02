import {
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@traderspost/ui/table'
import { cn } from 'cn'
import type { ReactNode } from 'react'

export interface TableColumn<Row> {
    /** Its head, which is not the same twice. That of the buttons can be empty. */
    name: string
    isNumber?: boolean
    /** Whether it says what the row is, as a symbol or an account. */
    isHead?: boolean
    cell: (row: Row) => ReactNode
}

/** A column by its name, for styles: "Open profit" is `open-profit`. */
const keyOf = (name: string) =>
    name === '' ? 'actions' : name.toLowerCase().replaceAll(' ', '-')

/**
 * A table that is a list of cards on a phone. With `cards="named"` each card has the names of the columns in it, for a table of amounts. The roles
 * are written out, as a browser takes such cards for no table by itself. Its parts are those of `@traderspost/ui/table`, but not the table around them: that
 * has a box of its own that scrolls sideways, and the head could not stay at the top of the box that you have around it.
 */
export const Table = <Row,>({
    label,
    columns,
    rows,
    keyOfRow,
    cards = 'short',
    onOpen,
    isChosen = () => false,
    levelOf = () => 0,
    className,
}: {
    /** What is in it, for a screen reader. */
    label?: string
    columns: TableColumn<Row>[]
    rows: Row[]
    keyOfRow: (row: Row) => string
    /** `short` has two lines for a position or an order, without names. */
    cards?: 'short' | 'named'
    /** A click anywhere in a row, but not on something in it. Have a button in the row that does the same, for a keyboard. */
    onOpen?: (row: Row) => void
    isChosen?: (row: Row) => boolean
    /** 1 for a row that is a part of the one above it. */
    levelOf?: (row: Row) => 0 | 1
    className?: string
}) => (
    // biome-ignore-start lint/a11y/noRedundantRoles: they are lost with `display`, as said above.
    <table
        role="table"
        aria-label={label}
        data-slot="table"
        className={cn(
            'tp-table tp:w-full tp:text-[13px] tp:tabular-nums',
            className,
        )}
        data-cards={cards}
        data-opens={onOpen !== undefined || undefined}
    >
        <TableHeader role="rowgroup">
            <TableRow role="row">
                {columns.map(({ name, isNumber = false }) => (
                    <TableHead
                        key={name}
                        scope="col"
                        role="columnheader"
                        data-column={keyOf(name)}
                        data-number={isNumber || undefined}
                    >
                        {name}
                    </TableHead>
                ))}
            </TableRow>
        </TableHeader>
        <TableBody role="rowgroup">
            {rows.map(row => (
                <TableRow
                    key={keyOfRow(row)}
                    role="row"
                    data-state={isChosen(row) ? 'selected' : undefined}
                    data-part={levelOf(row) === 1 || undefined}
                    onClick={({ target }) => {
                        const isOnButton =
                            target instanceof Element &&
                            target.closest('button, a, input, select') !== null
                        // Nor when words in it were selected.
                        if (!isOnButton && !String(getSelection())) {
                            onOpen?.(row)
                        }
                    }}
                >
                    {columns.map(
                        ({ name, isNumber = false, isHead = false, cell }) => {
                            const Cell = isHead ? TableHead : TableCell

                            return (
                                <Cell
                                    key={name}
                                    role={isHead ? 'rowheader' : 'cell'}
                                    scope={isHead ? 'row' : undefined}
                                    data-column={keyOf(name)}
                                    data-label={name}
                                    data-number={isNumber || undefined}
                                >
                                    {cell(row)}
                                </Cell>
                            )
                        },
                    )}
                </TableRow>
            ))}
        </TableBody>
    </table>
    // biome-ignore-end lint/a11y/noRedundantRoles: see above.
)
