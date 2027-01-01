// The locks on opening positions: for how long, and what the API says of them.
import type { Call } from './call.ts'
import { endOfSession } from './hours.ts'
import { now } from './market.ts'
import { invalid } from './problem.ts'

const MINUTE = 60_000
const MOST = 30 * 1_440 * MINUTE

/** Until when a lock is asked for. */
function untilOf({ duration, until }: Record<string, unknown>): number {
    if (until !== undefined && until !== null) {
        if (duration !== undefined) {
            throw invalid('until', 'Send a duration or an end, not both.')
        }
        const moment = Date.parse(String(until))
        if (!(moment > now() && moment <= now() + MOST)) {
            throw invalid(
                'until',
                'It must be a moment in the next thirty days.',
            )
        }

        return moment
    }
    const length = String(duration ?? '15')
    if (!['15', '30', '60', 'session'].includes(length)) {
        throw invalid('duration', 'It must be 15, 30, 60 or session.')
    }

    return length === 'session'
        ? endOfSession(now())
        : now() + Number(length) * MINUTE
}

interface Lockable {
    id: string
    lockedUntil: number
}

/** Locks them. What is locked for longer stays as it is. */
export function locked<Item extends Lockable>(
    call: Call,
    { found, not_found }: { found: Item[]; not_found: string[] },
    /** How many other accounts a locked account leaves open. Left out for a connection, which has all of them in it. */
    siblings?: (item: Item) => number,
) {
    const until = untilOf(call.body)
    const open = found.filter(one => one.lockedUntil < until)
    const closed = found.filter(one => one.lockedUntil >= until)
    const body = (item: Item, at: number, others: number | null = null) => ({
        id: item.id,
        scope: siblings === undefined ? 'connection' : 'account',
        entry_lock_until: new Date(at).toISOString(),
        sibling_accounts: others,
        note:
            (others ?? 0) > 0
                ? 'The other accounts of the connection stay open.'
                : null,
    })
    const lockOf = (item: Item) => body(item, until, siblings?.(item))
    const asked = new Date(until).toISOString()
    const kept = closed.map(item => body(item, item.lockedUntil))

    return call.answer(
        {
            requested_until: asked,
            would_lock: open.map(lockOf),
            already_locked: kept,
            not_found,
        },
        () => {
            for (const item of open) {
                item.lockedUntil = until
            }

            return {
                requested_until: asked,
                succeeded: open.map(lockOf),
                unchanged: kept,
                not_found,
            }
        },
    )
}
