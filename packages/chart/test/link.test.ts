// @vitest-environment jsdom
import type { Instrument } from '@traderspost/accounts'
import { beforeEach, expect, test } from 'vitest'
import { ACCOUNT } from '../../accounts/test/orders.ts'
import { readLink, writeLink } from '../src/link.ts'

const AAPL: Instrument = {
    symbol: 'AAPL',
    assetClass: 'us_equity',
    about: 'Apple',
}
const OTHER = { ...ACCOUNT, key: 'account2' }
const symbols = {
    find: async (text: string) =>
        [AAPL].filter(({ symbol }) => symbol.startsWith(text)),
}
const read = () =>
    readLink({ accounts: [ACCOUNT, OTHER], symbols, timeframe: '1' })

beforeEach(() => {
    localStorage.clear()
    history.replaceState(null, '', '/')
})

test('what is charted comes back from the address, and from the last visit without one', async () => {
    expect(await read()).toEqual({
        account: ACCOUNT,
        ticker: AAPL,
        timeframe: '1',
        isExtended: false,
    })
    const chosen = {
        account: OTHER,
        ticker: AAPL,
        timeframe: '15',
        isExtended: true,
    }
    writeLink(chosen)
    expect(await read()).toEqual(chosen)
    history.replaceState(null, '', '/')
    expect(await read()).toEqual(chosen)
})

test('what the link makes up is not taken', async () => {
    history.replaceState(null, '', '/?account=no&symbol=XX&timeframe=toString')

    expect(await read()).toMatchObject({
        account: ACCOUNT,
        ticker: AAPL,
        timeframe: '1',
    })
})
