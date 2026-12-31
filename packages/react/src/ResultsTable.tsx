import type { Account } from '@traderspost/accounts'
import {
    amountText,
    priceOrNone,
    signedPercent,
    wayOf,
    when,
} from '@traderspost/accounts/text'
import type { Results } from '@traderspost/analytics'
import {
    dayText,
    durationText,
    resultText,
    unknownText,
} from '@traderspost/analytics/text'
import type { AnalyticsTrade } from '@traderspost/sdk'
import { Button } from './Button.tsx'
import { PartState } from './PartState.tsx'
import { Pending } from './Pending.tsx'
import { Table, type TableColumn } from './Table.tsx'
import { useStore } from './use-store.ts'

/** The trades of the range or of the day that is chosen in the calendar, the newest first. Each is an entry and its exit. */
export function ResultsTable({
    results,
    accounts = [],
    onOpen,
    className = '',
}: {
    results: Results
    /** For their names. With more than one there is a column for them. */
    accounts?: Account[]
    /** A click on a trade, as to show `ResultDialog`. */
    onOpen?: (trade: AnalyticsTrade) => void
    className?: string
}) {
    useStore(results)
    const { trades, day, hasMore } = results
    const columns: TableColumn<AnalyticsTrade>[] = [
        {
            name: 'Symbol',
            isHead: true,
            cell: trade =>
                onOpen === undefined ? (
                    trade.symbol
                ) : (
                    <Button
                        look="bare"
                        size="none"
                        className="tp:font-bold"
                        onClick={() => onOpen(trade)}
                    >
                        {trade.symbol}
                    </Button>
                ),
        },
        {
            name: 'Side',
            cell: ({ side }) => (
                <span data-way={side === 'buy' ? 'up' : 'down'}>
                    {side === 'buy' ? 'Long' : 'Short'}
                </span>
            ),
        },
        {
            name: 'Quantity',
            isNumber: true,
            cell: ({ quantity }) => amountText(quantity),
        },
        {
            name: 'Entry',
            isNumber: true,
            cell: ({ entryPrice }) => priceOrNone(entryPrice),
        },
        {
            name: 'Exit',
            isNumber: true,
            cell: ({ exitPrice }) => priceOrNone(exitPrice),
        },
        {
            name: 'Net P&L',
            isNumber: true,
            cell: trade =>
                trade.netPnl === null ? (
                    <small>{unknownText(trade)}</small>
                ) : (
                    <span data-way={wayOf(Number(trade.netPnl))}>
                        {resultText(trade.netPnl)}{' '}
                        <small>
                            {signedPercent(
                                trade.roiPercent === null
                                    ? null
                                    : Number(trade.roiPercent),
                            )}
                        </small>
                    </span>
                ),
        },
        {
            name: 'Held',
            isNumber: true,
            cell: ({ durationSeconds }) => durationText(durationSeconds),
        },
        ...(accounts.length > 1
            ? [
                  {
                      name: 'Account',
                      cell: (trade: AnalyticsTrade) =>
                          accounts.find(
                              ({ id, mode }) =>
                                  id === trade.connectionAccountId &&
                                  mode === trade.mode,
                          )?.label ?? '–',
                  },
              ]
            : []),
        {
            name: 'Closed',
            isNumber: true,
            cell: ({ exitAt }) => when(exitAt?.getTime() ?? 0),
        },
    ]

    return (
        <section aria-label="Trades" className={className}>
            {day !== null && (
                <p className="tp-result-day">
                    Trades of {dayText(day, true)}{' '}
                    <Button look="link" onClick={() => results.setDay(null)}>
                        Show the whole range
                    </Button>
                </p>
            )}
            <PartState
                results={results}
                part={trades}
                waiting={
                    <p className="tp-result-none">
                        <Pending width="20ch" />
                    </p>
                }
            >
                {rows =>
                    rows.length === 0 ? (
                        <p className="tp-result-none">No trades.</p>
                    ) : (
                        <>
                            <div className="tp-result-scroll">
                                <Table
                                    label="Trades"
                                    cards="named"
                                    rows={rows}
                                    keyOfRow={({ id }) => id}
                                    columns={columns}
                                    {...(onOpen !== undefined && { onOpen })}
                                />
                            </div>
                            {hasMore && (
                                <Button
                                    className="tp-result-more"
                                    disabled={trades.state === 'loading'}
                                    onClick={() => results.more()}
                                >
                                    Show more trades
                                </Button>
                            )}
                        </>
                    )
                }
            </PartState>
        </section>
    )
}
