// What a component is. Each one is a file in `components/`, and gets only what it asks for in `needs`.
import type {
    Account,
    AccountBook,
    Instrument,
    LiveStream,
    Notice,
    Portfolio,
    Signals,
    Watchlist,
} from '@traderspost/accounts'
import type { Results } from '@traderspost/analytics'
import type { ChartGrid, TradingChart } from '@traderspost/chart'
import type { Strategy } from '@traderspost/engine'
import type { QuickTrader, Ticket, Trader } from '@traderspost/orders'
import type { Backtest, Study } from '@traderspost/runner'
import type { TradersPostClient } from '@traderspost/sdk'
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
        /** A list of symbols of this component alone, with the price of each. It is kept. Draw it with `useStore(prices, 100)`. */
        prices: Watchlist
        /** The price of the symbol in front, or null while it is not known. */
        price: number | null
    }
    /** The account that is chosen. A component looks at it and sends no orders. */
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
    /** Several charts beside each other. For the `ChartGridView` of `@traderspost/react/chart`. */
    grid: {
        grid: ChartGrid
    }
    /** A strategy on past prices. All components with it show the same test. Wherever its numbers are, `TestNotes` has to be too. */
    test: {
        test: Backtest
        /** Looks for better inputs. */
        study: Study
        /** Those of the library, and one to start with. */
        strategies: Strategy[]
    }
    /** Tells when an order of the account fills. For `SignalToasts` and `SignalSettings`. */
    signals: {
        signals: Signals
    }
    /** To place orders in the chosen account. Have the `ReviewDialog` with it. */
    orders: {
        book: AccountBook
        /** The price of the symbol in front, or null while it is not known. */
        price: number | null
        orders: {
            /** The order form, for the symbol in front. */
            ticket: Ticket
            /** Asks with a review before anything goes out: `trader.confirmation`. */
            trader: Trader
            /** One-tap trading, which is off until the person turns it on. */
            quick: QuickTrader
            /** What was done, in words. */
            notice: Notice
            /** Signs in again to be allowed to trade. */
            allow: () => void
        }
    }
    /** All there is: every call of the SDK, signed in as the person, with orders too. */
    sdk: {
        client: TradersPostClient
        /** What happens live. */
        stream: LiveStream
        account: Account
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

export interface Component<N extends Need = Need> {
    name: string
    needs: readonly N[]
    Component: (props: Props<N>) => ReactNode
}

export const defineComponent = <const N extends Need = never>(
    component: Component<N>,
): Component<N> => component
