// What a widget is. Each one is a file in `widgets/`, and gets only what it asks for in `needs`.
import type {
    AccountBook,
    Instrument,
    Portfolio,
    Watchlist,
} from '@traderspost/accounts'
import type { Results } from '@traderspost/analytics'
import type { TradingChart } from '@traderspost/chart'
import type { ReactNode } from 'react'

interface Given {
    /** The symbol in front, which all pages beside it share. */
    symbol: {
        symbol: Instrument
        /** Shows another one, here and in the pages beside it. */
        choose: (symbol: Instrument) => void
        /** Finds symbols, for a `SymbolPicker`. */
        find: (text: string) => Promise<Instrument[]>
    }
    /** Live prices. */
    prices: {
        /** A list of symbols of this widget alone, with the price of each. It is kept. Draw it with `useStore(prices, 100)`. */
        prices: Watchlist
        /** The price of the symbol in front, or null while it is not known. */
        price: number | null
    }
    /** The account that is chosen. A widget looks at it and sends no orders. */
    account: {
        /** Its positions, orders, profit and balance. Draw it with `useStore(book, 100)`. */
        book: AccountBook
    }
    /** The same, with its orders that are over in `book.past`. That is one more read at the broker. */
    history: {
        book: AccountBook
    }
    /** All accounts at once. Each is read at its broker, so ask for it only when one is not enough. */
    accounts: {
        /** A book for each, and their sums. Draw it with `useStore(portfolio, 100)`. */
        portfolio: Portfolio
    }
    /** A live chart of the symbol in front, with the trades of the account on it. For the parts of `@traderspost/react/chart`. */
    chart: {
        chart: TradingChart
    }
    /** How the chosen account traded in the last 90 days. */
    results: {
        /** The sums, the line of the profit, a month of days, and what each symbol made. For the parts of `@traderspost/react/analytics`. */
        results: Results
    }
}
export type Need = keyof Given
type All<T> = (T extends unknown ? (one: T) => void : never) extends (
    one: infer Whole,
) => void
    ? Whole
    : never
export type Props<N extends Need = never> = [N] extends [never]
    ? object
    : All<Given[N]>

export interface Widget<N extends Need = Need> {
    name: string
    needs: readonly N[]
    Widget: (props: Props<N>) => ReactNode
}

export const defineWidget = <const N extends Need = never>(
    widget: Widget<N>,
): Widget<N> => widget
