import type { Order } from '@traderspost/sdk'
import type { Account } from './accounts.ts'
import { filledText } from './facts.ts'
import { isWorking } from './orders.ts'
import type { PriceAlert, Reached } from './price-alerts.ts'
import { amountText, priceText } from './prices.ts'
import type { Signal } from './signals.ts'

/** What an alert waits for: "AAPL rises to 350.00". */
export const alertText = ({ symbol, way, price }: PriceAlert): string =>
    `${symbol} ${way === 'up' ? 'rises' : 'falls'} to ${priceText(price)}`

/** A price that was reached, for `Signals`. */
export const alertSignal = ({
    alert: { symbol, assetClass, price: wanted, way },
    price,
    isDelayed,
}: Reached): Omit<Signal, 'id'> => ({
    kind: 'alert',
    title: `${symbol} ${way === 'up' ? 'rose' : 'fell'} to ${priceText(wanted)}`,
    text: `Last trade at ${priceText(price)}${isDelayed ? ', with delayed prices' : ''}.`,
    instrument: { symbol, assetClass },
})

/** An order that filled, for `Signals`. `quantity` is what a `FillWatch` tells. */
export const fillSignal = (
    order: Order,
    quantity: number,
    account: Account,
): Omit<Signal, 'id'> => {
    const { side, symbol, assetClass, averageFillPrice } = order
    const isPart = isWorking(order)

    return {
        kind: 'fill',
        title: `${side === 'buy' ? 'Bought' : 'Sold'} ${amountText(quantity)} ${symbol}${averageFillPrice === null ? '' : ` at ${priceText(averageFillPrice)}`}`,
        text: `${isPart ? `${filledText(order)} filled so far. ` : ''}${account.label}`,
        spoken: isPart ? 'Order partly filled' : 'Order filled',
        instrument: { symbol, assetClass },
    }
}
