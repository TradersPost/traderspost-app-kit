// What is charted, in the address of the page: a chart can be linked, bookmarked and reloaded. Without a link it is that of the last visit.

import {
    type Account,
    type Instrument,
    readStored,
    type SymbolSearch,
    writeStored,
} from '@traderspost/accounts'
import type { TickerAssetClass } from '@traderspost/sdk'
import { type Chosen, TIMEFRAMES } from './market.ts'

const LAST_CHART = 'traderspost-last-chart'

/** What the link asks for, as far as the customer has it. */
export async function readLink({
    accounts,
    symbols,
    timeframe: start = '5',
}: {
    accounts: [Account, ...Account[]]
    symbols: Pick<SymbolSearch, 'find'>
    /** The one of `TIMEFRAMES` to start with. */
    timeframe?: string
}): Promise<Chosen> {
    const last = readStored(LAST_CHART)
    const asked = new URLSearchParams(
        location.search || (typeof last === 'string' ? last : ''),
    )
    const account =
        accounts.find(({ key }) => key === asked.get('account')) ?? accounts[0]
    const timeframe = asked.get('timeframe') ?? ''

    return {
        account,
        ticker: await tickerOf(
            symbols,
            account,
            asked.get('symbol')?.trim().toUpperCase() ?? '',
            asked.get('asset-class') as TickerAssetClass | null,
        ),
        timeframe: Object.hasOwn(TIMEFRAMES, timeframe) ? timeframe : start,
        isExtended: asked.get('hours') === 'extended',
    }
}

/**
 * Calls back with what to chart when the address of the open page changes, as somebody goes back, or another program puts a link in it.
 * What `writeLink` does is not told. Gives how to stop that.
 */
export function followLink(
    options: Parameters<typeof readLink>[0],
    onChange: (chosen: Chosen) => void,
): () => void {
    let latest = 0
    const read = () => {
        latest += 1
        const mine = latest
        readLink(options).then(chosen => {
            // Another one came while the symbol was looked up.
            if (mine === latest) {
                onChange(chosen)
            }
        }, console.error)
    }
    addEventListener('popstate', read)

    return () => {
        latest += 1
        removeEventListener('popstate', read)
    }
}

/** What to chart: what was asked for, or else the first thing the account can show. */
async function tickerOf(
    symbols: Pick<SymbolSearch, 'find'>,
    account: Account,
    symbol: string,
    assetClass: TickerAssetClass | null,
): Promise<Instrument> {
    const known = symbol === '' ? [] : await symbols.find(symbol, account)
    const exact = known.find(
        row =>
            row.symbol === symbol &&
            (assetClass === null || row.assetClass === assetClass),
    )
    if (exact !== undefined) {
        return exact
    }
    if (symbol !== '' && assetClass !== null) {
        return { symbol, assetClass, about: '' }
    }
    const first = known[0] ?? (await symbols.find('', account))[0]
    if (first === undefined) {
        throw new Error('This account has no symbols to chart.')
    }

    return first
}

/** Puts what is charted in the address, without a new entry in the history. */
export function writeLink({
    account,
    ticker,
    timeframe,
    isExtended,
}: Chosen): void {
    const link = new URLSearchParams({
        account: account.key,
        symbol: ticker.symbol,
        'asset-class': ticker.assetClass,
        timeframe,
        hours: isExtended ? 'extended' : 'regular',
    }).toString()
    history.replaceState(null, '', `?${link}`)
    writeStored(LAST_CHART, link)
}
