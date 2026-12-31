import type { Backtest } from '@traderspost/runner'
import {
    accountRows,
    type MeasureRow,
    tradeRows,
} from '@traderspost/runner/text'
import { cx } from './looks.ts'
import { Table } from './Table.tsx'
import { useStore } from './use-store.ts'

/** A name with what it means below it. */
const Name = ({ name, about }: MeasureRow) => (
    <>
        {name}
        {about !== undefined && <small>{about}</small>}
    </>
)

/** Everything there is to say about a test: the numbers of the account, and those of all trades, the long ones and the short ones. */
export function MeasureTables({
    test,
    className = '',
}: {
    test: Backtest
    className?: string
}) {
    useStore(test)
    const { result, measures } = test
    if (result === null || measures === null) {
        return null
    }

    return (
        <div className={cx('tp-measures', className)}>
            <dl className="tp-details" aria-label="The account">
                {accountRows(measures, result).map(row => (
                    <div key={row.name}>
                        <dt>
                            <Name {...row} />
                        </dt>
                        <dd>{row.values[0]}</dd>
                    </div>
                ))}
            </dl>
            <Table
                label="The trades"
                cards="named"
                rows={tradeRows(measures)}
                keyOfRow={({ name }) => name}
                columns={[
                    {
                        name: 'Trades',
                        isHead: true,
                        cell: row => <Name {...row} />,
                    },
                    ...['All', 'Long', 'Short'].map((name, index) => ({
                        name,
                        isNumber: true,
                        cell: ({ values }: MeasureRow) => values[index],
                    })),
                ]}
            />
        </div>
    )
}
