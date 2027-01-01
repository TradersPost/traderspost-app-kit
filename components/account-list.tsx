import type { AccountBook } from '@traderspost/accounts'
import { amountIn } from '@traderspost/accounts/text'
import {
    AccountName,
    Profit,
    Table,
    type TableColumn,
    useStore,
} from '@traderspost/react'
import { defineComponent } from '../component.ts'

/** Each account with its balance and its profit. A dash is what its broker does not say. */
export default defineComponent({
    name: 'Accounts',
    needs: ['accounts'],
    Component({ portfolio }) {
        useStore(portfolio, 250)

        return (
            <Table
                label="Accounts"
                columns={COLUMNS}
                rows={portfolio.books}
                keyOfRow={({ account }) => account.id ?? ''}
                cards="named"
            />
        )
    },
})

const COLUMNS: TableColumn<AccountBook>[] = [
    {
        name: 'Account',
        isHead: true,
        cell: ({ account }) => <AccountName account={account} />,
    },
    {
        name: 'Worth',
        isNumber: true,
        cell: ({ balance: { now } }) =>
            now === null ? '–' : amountIn(now.value, now.currency),
    },
    {
        name: 'Today',
        isNumber: true,
        cell: ({ balance: { now } }) => <Profit amount={now?.day ?? null} />,
    },
    {
        name: 'Open profit',
        isNumber: true,
        cell: ({ openProfit }) => <Profit amount={openProfit} />,
    },
    {
        name: 'Positions',
        isNumber: true,
        cell: ({ positions }) => positions.size,
    },
]
