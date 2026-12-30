import type { Ticker, TradersPostClient } from '@traderspost/sdk'
import type { Instrument } from './accounts.ts'

/** What TradersPost lists a symbol as, or null for what it does not list, as an option or an index. */
export async function listedAs(
    client: TradersPostClient,
    { symbol, assetClass }: Pick<Instrument, 'symbol' | 'assetClass'>,
): Promise<Ticker | null> {
    if (['index', 'option', 'index_options'].includes(assetClass)) {
        return null
    }
    const { data } = await client.tickers.list({
        query: symbol,
        assetClass,
        includeContracts: assetClass === 'futures',
        limit: 20,
    })

    return (
        data.find(({ name }) => name === symbol) ??
        data.find(({ currentContract }) => currentContract?.name === symbol) ??
        null
    )
}
