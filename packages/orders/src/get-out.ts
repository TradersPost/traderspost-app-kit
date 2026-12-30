// Gets out of a whole account: cancels every order that works in it, and closes every position.

import {
    type AccountBook,
    accepted,
    type HeldPosition,
    hasCode,
    idOf,
    mayHaveBeenSent,
    RejectedError,
} from '@traderspost/accounts'
import type { AssetClass, Order, TradersPostClient } from '@traderspost/sdk'
import { until } from './until.ts'

/** What became of it. It is flat when nothing is left. */
export interface GotOut {
    /** What the broker still says is there. */
    positions: HeldPosition[]
    orders: Order[]
    /** What went wrong on the way. */
    errors: unknown[]
    /** Whether an answer is missing: the broker may have an order to close. */
    isUnclear: boolean
}

const CANCELED_MS = 3_000
const CLOSED_MS = 8_000

/**
 * It goes on when a step fails or takes long: that it gets out matters more. Each order to close is sent once. Only call it when the person said
 * so: it closes what your app did not open too.
 */
export async function getOut(
    client: TradersPostClient,
    book: AccountBook,
): Promise<GotOut> {
    const id = idOf(book.account)
    const errors: unknown[] = []
    let isUnclear = false
    const failed = (error: unknown) => {
        errors.push(error)
        isUnclear ||= mayHaveBeenSent(error)
    }
    const left = (all: { message: string }[]) =>
        errors.push(...all.map(({ message }) => new RejectedError(message)))

    try {
        await cancelAll()
    } catch (error) {
        // That a cancel is not clear shows in the orders that are left.
        errors.push(error)
    }
    // Until then some brokers keep the shares for the exits.
    await until(book, () => book.working.length === 0, CANCELED_MS)
    try {
        await closeAll()
    } catch (error) {
        failed(error)
    }
    const isFlat = () => book.positions.size + book.working.length === 0
    if (book.link !== 'live' || !(await until(book, isFlat, CLOSED_MS))) {
        await book.load()
    }

    // After a read that failed the book is empty, and that does not say that the account is.
    isUnclear ||= book.read !== 'ready'

    return {
        positions: [...book.positions.values()],
        orders: book.working,
        errors,
        isUnclear,
    }

    async function cancelAll(): Promise<void> {
        try {
            const { failed: refused } = await client.orders.cancelAll(
                { id },
                { timeout: CLOSED_MS },
            )
            left(refused)
        } catch (error) {
            if (!hasCode(error, 'too_many_orders')) {
                throw error
            }
            const orders = book.working.filter(one => !book.isForAnother(one))
            const ends = await Promise.allSettled(
                orders.map(order =>
                    client.orders.cancel({ id, orderId: order.id ?? '' }),
                ),
            )
            errors.push(...reasonsOf(ends))
        }
    }

    async function closeAll(): Promise<void> {
        try {
            const result = await client.positions.closeAll({ id })
            left(result.failed)
            isUnclear ||=
                result.unknownSymbols.length > 0 ||
                result.failed.some(one => one.mayHaveBeenSent)
        } catch (error) {
            if (!hasCode(error, 'too_many_positions')) {
                throw error
            }
            const ends = await Promise.allSettled(
                [...book.positions.values()].map(
                    async ({ symbol, assetClass }) =>
                        accepted(
                            await client.positions.close({
                                id,
                                symbol,
                                assetClass: assetClass as AssetClass,
                            }),
                        ),
                ),
            )
            reasonsOf(ends).forEach(failed)
        }
    }
}

const reasonsOf = (ends: PromiseSettledResult<unknown>[]): unknown[] =>
    ends.flatMap(end => (end.status === 'rejected' ? [end.reason] : []))
