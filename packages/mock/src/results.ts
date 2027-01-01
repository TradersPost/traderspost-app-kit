// What Analytics says of the trades, and what an app opens its streams with.
import type { Handlers } from './connections.ts'
import type { OperationId } from './operations.ts'
import { only, Problem } from './problem.ts'
import type { MockStreams } from './stream.ts'
import type { World } from './world.ts'

export function resultHandlers(
    { analytics, accounts, url }: World,
    streams: MockStreams,
) {
    return {
        getAnalyticsSummary: ({ query }) => analytics.summary(query),
        getAnalyticsCumulativePnl: ({ query }) => analytics.cumulative(query),
        getAnalyticsCalendar: ({ query }) => analytics.calendar(query),
        getAnalyticsBreakdown: ({ query }) => analytics.breakdown(query),
        listAnalyticsTrades: ({ query }) => analytics.trades(query),
        getAnalyticsTrade: ({ id }) => only(analytics.trade(id), 'trade'),
        createStreamingSession: ({ scopes, body, owner }) => {
            if (streams.isOff) {
                throw new Problem(
                    503,
                    'service_unavailable',
                    'The streams are away for a moment.',
                    { headers: { 'Retry-After': '5' } },
                )
            }
            const asked = Array.isArray(body.accounts) ? body.accounts : []
            for (const { connection_account_id: id } of asked) {
                only(
                    accounts.find(one => one.id === id),
                    'connection account',
                )
            }

            return streams.session(url, scopes, owner)
        },
    } satisfies Partial<Handlers<OperationId>>
}
