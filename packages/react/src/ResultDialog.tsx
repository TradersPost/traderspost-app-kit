import type { Account } from '@traderspost/accounts'
import {
    amountText,
    momentText,
    priceOrNone,
    signedPercent,
    wayOf,
} from '@traderspost/accounts/text'
import {
    durationText,
    resultText,
    unknownText,
} from '@traderspost/analytics/text'
import type { AnalyticsTrade } from '@traderspost/sdk'
import type { ReactNode } from 'react'
import { AccountLine } from './AccountLine.tsx'
import { CloseButton } from './Button.tsx'
import { Dialog } from './Dialog.tsx'
import { type Detail, Details, Figures } from './Facts.tsx'
import { ACTIONS, HEADER, LINK, PART } from './looks.ts'

const costText = (amount: string | null) =>
    amount === null
        ? 'Not known'
        : resultText(Math.abs(Number(amount))).slice(1)
const timeText = (at: Date | null) =>
    at === null ? 'Not known' : momentText(at)

/** One trade, from its entry to its exit, with what it cost. */
export function ResultDialog({
    trade,
    account,
    onClose,
    children,
}: {
    trade: AnalyticsTrade
    account?: Account | undefined
    onClose: () => void
    /** Below the details, as notes of your own. */
    children?: ReactNode
}) {
    const { netPnl, roiPercent, side, financing } = trade
    const isLong = side === 'buy'
    const moments: [name: string, details: Detail[]][] = [
        [
            'Entry',
            [
                { name: 'Price', value: priceOrNone(trade.entryPrice) },
                { name: 'Time', value: timeText(trade.entryAt) },
            ],
        ],
        ...(trade.exitPrice === null
            ? []
            : ([
                  [
                      'Exit',
                      [
                          {
                              name: 'Price',
                              value: priceOrNone(trade.exitPrice),
                          },
                          { name: 'Time', value: timeText(trade.exitAt) },
                      ],
                  ],
              ] satisfies [string, Detail[]][])),
        [
            'What it made',
            [
                { name: 'Gross P&L', value: resultText(trade.grossPnl) },
                { name: 'Commissions', value: costText(trade.commissions) },
                { name: 'Fees', value: costText(trade.fees) },
                ...(financing === null
                    ? []
                    : [{ name: 'Financing', value: resultText(financing) }]),
            ],
        ],
    ]

    return (
        <Dialog
            isLight
            className="tp-result-dialog"
            aria-label={`Trade in ${trade.symbol}`}
            onClose={onClose}
        >
            <header className={HEADER}>
                <h2 className="tp-head">
                    <span
                        className="tp-side"
                        data-side={isLong ? 'up' : 'down'}
                    >
                        {isLong ? 'Long' : 'Short'}
                    </span>
                    {amountText(trade.quantity)} {trade.symbol}
                </h2>
                <CloseButton label="Close" onClick={onClose} />
            </header>
            {account !== undefined && <AccountLine account={account} />}
            <Figures
                figures={[
                    {
                        name: 'Net P&L',
                        value:
                            netPnl === null
                                ? unknownText(trade)
                                : resultText(netPnl),
                        way: wayOf(Number(netPnl)),
                        note: signedPercent(
                            roiPercent === null ? null : Number(roiPercent),
                        ),
                    },
                    {
                        name: 'Held',
                        value: durationText(trade.durationSeconds),
                    },
                ]}
            />
            {moments.map(([name, details]) => (
                <section key={name} aria-label={name}>
                    <h3 className={PART}>{name}</h3>
                    <Details details={details} />
                </section>
            ))}
            {children}
            <div className={ACTIONS}>
                {/* A trade of a test has none. */}
                {trade.appUrl !== '' && (
                    <a
                        className={LINK}
                        href={trade.appUrl}
                        target="_blank"
                        rel="noreferrer"
                    >
                        Open in TradersPost
                    </a>
                )}
            </div>
        </Dialog>
    )
}
