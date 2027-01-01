import type {
    BrokerCapabilities,
    ConnectionAccount,
    Scope,
    TradersPostClient,
} from '@traderspost/sdk'
import { expect, test } from 'vitest'
import { accountsOf, openAccounts } from '../src/accounts.ts'
import { LiveStream } from '../src/live.ts'

type Can = Pick<
    BrokerCapabilities,
    'assetClasses' | 'historicalBarAssetClasses' | 'liveBarAssetClasses'
>
const brokers: Record<string, Can> = {
    'no bars': {
        assetClasses: ['futures'],
        historicalBarAssetClasses: [],
        liveBarAssetClasses: [],
    },
    'only past bars': {
        assetClasses: ['index_options'],
        historicalBarAssetClasses: ['index_options', 'index'],
        liveBarAssetClasses: [],
    },
    'all bars': {
        assetClasses: ['crypto'],
        historicalBarAssetClasses: ['crypto'],
        liveBarAssetClasses: ['crypto'],
    },
}

const client = {
    connectionAccounts: {
        async *listAll() {
            for (const name of Object.keys(brokers)) {
                yield {
                    id: name,
                    name,
                    broker: name,
                    brokerId: name,
                    brokerSlug: name,
                    mode: 'paper',
                } as ConnectionAccount
            }
        },
    },
    brokers: {
        getCapabilities: async ({ id }: { id: string }) => brokers[id],
    },
} as unknown as TradersPostClient

test('offers what a broker trades, and charts what it has bars of', async () => {
    const accounts = await accountsOf(client, new LiveStream(client), [])

    expect(
        accounts.map(({ broker, classes, feeds }) => [
            broker,
            classes,
            feeds.map(({ label }) => label),
        ]),
    ).toEqual([
        ['no bars', ['futures'], ['TradersPost']],
        [
            'only past bars',
            ['index_options', 'index'],
            ['only past bars', 'TradersPost'],
        ],
        // It has a stream, and not for this account.
        ['all bars', ['crypto'], ['TradersPost']],
    ])
})

test('reads the accounts while the stream is asked for', async () => {
    let opened = (_: unknown) => {}
    const waiting = {
        ...client,
        streaming: {
            open: () =>
                new Promise(resolve => {
                    opened = resolve
                }),
        },
    } as unknown as TradersPostClient
    const found: string[] = []
    const opening = openAccounts(waiting, [], {
        found: () => found.push('accounts'),
        connected: slug => found.push(slug),
    })
    await expect.poll(() => found).toContain('all bars')
    opened({
        accounts: [{ connectionAccountId: 'all bars', channels: ['bars'] }],
    })
    const { accounts } = await opening

    expect(accounts[2]?.feeds.map(({ label }) => label)).toEqual([
        'all bars',
        'TradersPost',
    ])
})

test('gives those first where the app can trade', async () => {
    const both = {
        ...client,
        connectionAccounts: {
            async *listAll() {
                for (const mode of ['live', 'paper']) {
                    yield {
                        id: mode,
                        name: mode,
                        broker: 'Alpaca',
                        mode,
                    } as ConnectionAccount
                }
            },
        },
    } as unknown as TradersPostClient
    const firstFor = async (scopes: Scope[]) =>
        (await accountsOf(both, new LiveStream(both), scopes))[0].mode

    expect(await firstFor(['write:trading:paper'])).toBe('paper')
    expect(await firstFor([])).toBe('live')
})
